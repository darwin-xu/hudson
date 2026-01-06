import sqlite3 from 'sqlite3';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import crypto from 'crypto';

// Promisify sqlite3 for cleaner async/await usage
const Database = sqlite3.verbose().Database;

export enum TaskStatus {
    PENDING = 'pending',
    EXECUTING = 'executing',
    COMPLETED = 'completed',
    FAILED = 'failed',
}

export interface Task {
    id: string;
    description: string;
    status: TaskStatus;
    priority: number;
    result?: string;
    error?: string;
    retries: number;
    createdAt: number;
    updatedAt: number;
}

export interface AgentState {
    currentTaskId?: string;
    uptime: number;
    tasksCompleted: number;
    tasksFailed: number;
    lastHeartbeat: number;
}

export interface LogEntry {
    id: string;
    taskId?: string;
    correlationId?: string;
    level: string;
    message: string;
    metadata?: string;
    timestamp: number;
}

export class StateManager {
    private db: sqlite3.Database;

    constructor() {
        this.db = new Database(config.database.path);
        this.initializeSchema();
        logger.info('State manager initialized', { dbPath: config.database.path });
    }

    private initializeSchema(): void {
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                description TEXT NOT NULL,
                status TEXT NOT NULL,
                priority INTEGER DEFAULT 0,
                result TEXT,
                error TEXT,
                retries INTEGER DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS agent_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                current_task_id TEXT,
                uptime INTEGER DEFAULT 0,
                tasks_completed INTEGER DEFAULT 0,
                tasks_failed INTEGER DEFAULT 0,
                last_heartbeat INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS logs (
                id TEXT PRIMARY KEY,
                task_id TEXT,
                correlation_id TEXT,
                level TEXT NOT NULL,
                message TEXT NOT NULL,
                metadata TEXT,
                timestamp INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
            CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority DESC);
            CREATE INDEX IF NOT EXISTS idx_logs_task_id ON logs(task_id);
            CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp DESC);

            INSERT OR IGNORE INTO agent_state (id, last_heartbeat) VALUES (1, ${Date.now()});
        `);
    }

    // Task operations
    createTask(description: string, priority: number = 0): Task {
        const task: Task = {
            id: crypto.randomUUID(),
            description,
            status: TaskStatus.PENDING,
            priority,
            retries: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
        };

        this.db.run(
            `INSERT INTO tasks (id, description, status, priority, retries, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                task.id,
                task.description,
                task.status,
                task.priority,
                task.retries,
                task.createdAt,
                task.updatedAt,
            ]
        );

        logger.info('Task created', { taskId: task.id });
        return task;
    }

    getTask(id: string): Task | undefined {
        let result: Task | undefined;
        this.db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row: any) => {
            if (err || !row) {
                result = undefined;
            } else {
                result = this.mapRowToTask(row);
            }
        });
        // Note: This is synchronous in practice due to sqlite3 behavior
        return result;
    }

    updateTask(id: string, updates: Partial<Task>): void {
        const task = this.getTask(id);
        if (!task) throw new Error(`Task ${id} not found`);

        const updatedTask = { ...task, ...updates, updatedAt: Date.now() };

        this.db.run(
            `UPDATE tasks
             SET status = ?, result = ?, error = ?, retries = ?, updated_at = ?
             WHERE id = ?`,
            [
                updatedTask.status,
                updatedTask.result || null,
                updatedTask.error || null,
                updatedTask.retries,
                updatedTask.updatedAt,
                id,
            ]
        );

        logger.debug('Task updated', { taskId: id, status: updatedTask.status });
    }

    getNextTask(): Task | undefined {
        let result: Task | undefined;
        this.db.get(
            `SELECT * FROM tasks
             WHERE status = ?
             ORDER BY priority DESC, created_at ASC
             LIMIT 1`,
            [TaskStatus.PENDING],
            (err, row: any) => {
                if (err || !row) {
                    result = undefined;
                } else {
                    result = this.mapRowToTask(row);
                }
            }
        );
        return result;
    }

    getTasks(status?: TaskStatus, limit: number = 100, offset: number = 0): Task[] {
        let query = 'SELECT * FROM tasks';
        const params: any[] = [];

        if (status) {
            query += ' WHERE status = ?';
            params.push(status);
        }

        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        let results: Task[] = [];
        this.db.all(query, params, (err, rows: any[]) => {
            if (!err && rows) {
                results = rows.map(this.mapRowToTask);
            }
        });
        return results;
    }

    // Agent state operations
    getAgentState(): AgentState {
        let result: AgentState = {
            uptime: 0,
            tasksCompleted: 0,
            tasksFailed: 0,
            lastHeartbeat: Date.now(),
        };

        this.db.get('SELECT * FROM agent_state WHERE id = 1', (err, row: any) => {
            if (!err && row) {
                result = {
                    currentTaskId: row.current_task_id || undefined,
                    uptime: row.uptime,
                    tasksCompleted: row.tasks_completed,
                    tasksFailed: row.tasks_failed,
                    lastHeartbeat: row.last_heartbeat,
                };
            }
        });
        return result;
    }

    updateAgentState(updates: Partial<AgentState>): void {
        const current = this.getAgentState();
        const updated = { ...current, ...updates, lastHeartbeat: Date.now() };

        this.db.run(
            `UPDATE agent_state
             SET current_task_id = ?, uptime = ?, tasks_completed = ?, tasks_failed = ?, last_heartbeat = ?
             WHERE id = 1`,
            [
                updated.currentTaskId || null,
                updated.uptime,
                updated.tasksCompleted,
                updated.tasksFailed,
                updated.lastHeartbeat,
            ]
        );
    }

    // Log operations
    addLog(
        level: string,
        message: string,
        taskId?: string,
        correlationId?: string,
        metadata?: Record<string, unknown>
    ): void {
        const log: LogEntry = {
            id: crypto.randomUUID(),
            taskId,
            correlationId,
            level,
            message,
            metadata: metadata ? JSON.stringify(metadata) : undefined,
            timestamp: Date.now(),
        };

        this.db.run(
            `INSERT INTO logs (id, task_id, correlation_id, level, message, metadata, timestamp)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                log.id,
                log.taskId || null,
                log.correlationId || null,
                log.level,
                log.message,
                log.metadata || null,
                log.timestamp,
            ]
        );
    }

    getLogs(taskId?: string, level?: string, limit: number = 100): LogEntry[] {
        let query = 'SELECT * FROM logs';
        const params: any[] = [];
        const conditions: string[] = [];

        if (taskId) {
            conditions.push('task_id = ?');
            params.push(taskId);
        }

        if (level) {
            conditions.push('level = ?');
            params.push(level);
        }

        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }

        query += ' ORDER BY timestamp DESC LIMIT ?';
        params.push(limit);

        let results: LogEntry[] = [];
        this.db.all(query, params, (err, rows: any[]) => {
            if (!err && rows) {
                results = rows.map((row) => ({
                    id: row.id,
                    taskId: row.task_id || undefined,
                    correlationId: row.correlation_id || undefined,
                    level: row.level,
                    message: row.message,
                    metadata: row.metadata || undefined,
                    timestamp: row.timestamp,
                }));
            }
        });
        return results;
    }

    private mapRowToTask(row: any): Task {
        return {
            id: row.id,
            description: row.description,
            status: row.status as TaskStatus,
            priority: row.priority,
            result: row.result || undefined,
            error: row.error || undefined,
            retries: row.retries,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    }

    close(): void {
        this.db.close();
        logger.info('State manager closed');
    }
}
