import { Agent } from '../agent/agent.js';
import { APIServer } from '../api/server.js';
import { logger } from '../utils/logger.js';
import { configLoader } from '../utils/config.js';

async function main() {
    try {
        logger.info('Starting Hudson AI Agent');

        // Validate configuration
        configLoader.validate();

        // Create agent and API server
        const agent = new Agent();
        const apiServer = new APIServer(agent);

        // Start API server
        await apiServer.start();

        // Start agent
        await agent.start();

        // Graceful shutdown
        const shutdown = async () => {
            logger.info('Shutting down...');
            await agent.stop();
            await apiServer.stop();
            process.exit(0);
        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
    } catch (error) {
        const err = error as Error;
        logger.error('Failed to start Hudson', err);
        process.exit(1);
    }
}

main();
