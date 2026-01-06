import express, { Request, Response } from 'express';
import { StateManager, TaskStatus } from '../../agent/state.js';

const stateManager = new StateManager();

export const tasksRouter = express.Router();

// POST /api/tasks - Create new task
tasksRouter.post('/', (req: Request, res: Response) => {
    try {
        const { description, priority = 0 } = req.body;

        if (!description || typeof description !== 'string') {
            res.status(400).json({ error: 'Description is required' });
            return;
        }

        const task = stateManager.createTask(description, priority);
        res.status(201).json(task);
    } catch (error) {
        const err = error as Error;
        res.status(500).json({ error: err.message });
    }
});

// GET /api/tasks/:id - Get task by ID
tasksRouter.get('/:id', (req: Request, res: Response) => {
    try {
        const task = stateManager.getTask(req.params.id);

        if (!task) {
            res.status(404).json({ error: 'Task not found' });
            return;
        }

        res.json(task);
    } catch (error) {
        const err = error as Error;
        res.status(500).json({ error: err.message });
    }
});

// GET /api/tasks - List tasks
tasksRouter.get('/', (req: Request, res: Response) => {
    try {
        const status = req.query.status as TaskStatus | undefined;
        const limit = parseInt(req.query.limit as string) || 100;
        const offset = parseInt(req.query.offset as string) || 0;

        const tasks = stateManager.getTasks(status, limit, offset);
        res.json({
            tasks,
            limit,
            offset,
            total: tasks.length,
        });
    } catch (error) {
        const err = error as Error;
        res.status(500).json({ error: err.message });
    }
});
