import express, { Request, Response } from 'express';
import { Agent } from '../../agent/agent.js';

let agent: Agent | null = null;

export function setAgent(agentInstance: Agent): void {
    agent = agentInstance;
}

export const statusRouter = express.Router();

// GET /api/status - Get agent status
statusRouter.get('/', (req: Request, res: Response) => {
    try {
        if (!agent) {
            res.status(503).json({ error: 'Agent not initialized' });
            return;
        }

        const state = agent.getState();
        res.json(state);
    } catch (error) {
        const err = error as Error;
        res.status(500).json({ error: err.message });
    }
});
