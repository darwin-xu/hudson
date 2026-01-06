import express, { Request, Response } from 'express';
import { StateManager } from '../../agent/state.js';

const stateManager = new StateManager();

export const logsRouter = express.Router();

// GET /api/logs - Get logs
logsRouter.get('/', (req: Request, res: Response) => {
    try {
        const taskId = req.query.taskId as string | undefined;
        const level = req.query.level as string | undefined;
        const limit = parseInt(req.query.limit as string) || 100;

        const logs = stateManager.getLogs(taskId, level, limit);
        res.json({ logs, limit });
    } catch (error) {
        const err = error as Error;
        res.status(500).json({ error: err.message });
    }
});
