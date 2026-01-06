import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { Agent } from '../agent/agent.js';
import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';

export class WebSocketManager {
    private wss: WebSocketServer;
    private clients: Set<WebSocket>;
    private agent: Agent;

    constructor(server: Server, agent: Agent) {
        this.wss = new WebSocketServer({ server, path: '/ws' });
        this.clients = new Set();
        this.agent = agent;

        this.setupWebSocket();
        this.setupAgentListeners();
    }

    private setupWebSocket(): void {
        this.wss.on('connection', (ws: WebSocket) => {
            logger.info('WebSocket client connected');
            this.clients.add(ws);

            // Send initial agent state
            ws.send(
                JSON.stringify({
                    type: 'agent:state',
                    payload: this.agent.getState(),
                })
            );

            ws.on('close', () => {
                logger.info('WebSocket client disconnected');
                this.clients.delete(ws);
            });

            ws.on('error', (error: Error) => {
                logger.error('WebSocket error', error);
                this.clients.delete(ws);
            });
        });

        // Ping clients periodically to keep connections alive
        setInterval(() => {
            this.clients.forEach((ws) => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.ping();
                }
            });
        }, config.api.websocket.pingInterval);
    }

    private setupAgentListeners(): void {
        // Broadcast task events to all connected clients
        this.agent.eventBus.on('task:started', (task) => {
            this.broadcast({ type: 'task:updated', payload: task });
        });

        this.agent.eventBus.on('task:completed', (task) => {
            this.broadcast({ type: 'task:updated', payload: task });
        });

        this.agent.eventBus.on('task:failed', (task) => {
            this.broadcast({ type: 'task:updated', payload: task });
        });

        this.agent.eventBus.on('task:updated', (task) => {
            this.broadcast({ type: 'task:updated', payload: task });
        });

        this.agent.eventBus.on('agent:state', (state) => {
            this.broadcast({ type: 'agent:state', payload: state });
        });

        this.agent.eventBus.on('agent:error', (error) => {
            this.broadcast({
                type: 'agent:error',
                payload: { message: error.message },
            });
        });
    }

    private broadcast(message: { type: string; payload: unknown }): void {
        const data = JSON.stringify(message);

        this.clients.forEach((ws) => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(data);
            }
        });
    }

    close(): void {
        this.clients.forEach((ws) => ws.close());
        this.wss.close();
    }
}
