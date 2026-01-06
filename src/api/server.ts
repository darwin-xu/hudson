import express from 'express';
import { createServer } from 'http';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import { Agent } from '../agent/agent.js';
import { WebSocketManager } from './websocket.js';
import { tasksRouter } from './routes/tasks.js';
import { statusRouter, setAgent } from './routes/status.js';
import { logsRouter } from './routes/logs.js';

export class APIServer {
    private app: express.Application;
    private server: ReturnType<typeof createServer>;
    private agent: Agent;
    private wsManager?: WebSocketManager;

    constructor(agent: Agent) {
        this.app = express();
        this.agent = agent;
        this.server = createServer(this.app);

        this.setupMiddleware();
        this.setupRoutes();
    }

    private setupMiddleware(): void {
        this.app.use(express.json());

        // CORS
        if (config.api.cors.enabled) {
            this.app.use((req, res, next) => {
                const origin = req.headers.origin;
                if (origin && config.api.cors.origins.includes(origin)) {
                    res.setHeader('Access-Control-Allow-Origin', origin);
                }
                res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
                res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                next();
            });
        }

        // Request logging
        this.app.use((req, res, next) => {
            logger.debug('API request', {
                method: req.method,
                path: req.path,
                query: req.query,
            });
            next();
        });
    }

    private setupRoutes(): void {
        // Set agent for status route
        setAgent(this.agent);

        // API routes
        this.app.use('/api/tasks', tasksRouter);
        this.app.use('/api/status', statusRouter);
        this.app.use('/api/logs', logsRouter);

        // Health check
        this.app.get('/health', (req, res) => {
            res.json({ status: 'ok' });
        });

        // 404 handler
        this.app.use((req, res) => {
            res.status(404).json({ error: 'Not found' });
        });
    }

    async start(): Promise<void> {
        return new Promise((resolve) => {
            this.server.listen(config.api.port, () => {
                logger.info('API server started', { port: config.api.port });

                // Initialize WebSocket
                this.wsManager = new WebSocketManager(this.server, this.agent);

                resolve();
            });
        });
    }

    async stop(): Promise<void> {
        return new Promise((resolve, reject) => {
            // Close WebSocket connections
            this.wsManager?.close();

            // Close HTTP server
            this.server.close((err) => {
                if (err) {
                    logger.error('Error closing API server', err);
                    reject(err);
                } else {
                    logger.info('API server stopped');
                    resolve();
                }
            });
        });
    }
}
