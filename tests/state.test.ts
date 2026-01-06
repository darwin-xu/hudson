import { StateManager, TaskStatus } from '../src/agent/state';
import fs from 'fs';
import path from 'path';

describe('StateManager', () => {
    let stateManager: StateManager;
    const testDbPath = path.join(process.cwd(), 'data', `test-hudson-${Date.now()}.db`);

    beforeAll(() => {
        // Ensure data directory exists
        const dataDir = path.dirname(testDbPath);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
    });

    beforeEach(() => {
        // Create fresh state manager for each test with unique DB path
        const uniqueDbPath = `${testDbPath}-${Math.random()}.db`;
        stateManager = new StateManager(uniqueDbPath);
    });

    afterEach(() => {
        stateManager.close();
    });

    afterAll(() => {
        // Cleanup all test databases
        const dataDir = path.dirname(testDbPath);
        const files = fs.readdirSync(dataDir);
        files.forEach((file) => {
            if (file.startsWith('test-hudson-') && file.endsWith('.db')) {
                fs.unlinkSync(path.join(dataDir, file));
            }
        });
    });

    describe('Task operations', () => {
        it('should create a task', () => {
            const task = stateManager.createTask('Test task', 1);

            expect(task.id).toBeDefined();
            expect(task.description).toBe('Test task');
            expect(task.status).toBe(TaskStatus.PENDING);
            expect(task.priority).toBe(1);
        });

        it('should retrieve a task by ID', () => {
            const task = stateManager.createTask('Test task');
            const retrieved = stateManager.getTask(task.id);

            expect(retrieved).toEqual(task);
        });

        it('should update a task', () => {
            const task = stateManager.createTask('Test task');

            stateManager.updateTask(task.id, {
                status: TaskStatus.COMPLETED,
                result: 'Done',
            });

            const updated = stateManager.getTask(task.id);
            expect(updated?.status).toBe(TaskStatus.COMPLETED);
            expect(updated?.result).toBe('Done');
        });

        it('should get next pending task by priority', () => {
            stateManager.createTask('Low priority', 0);
            const highPriority = stateManager.createTask('High priority', 10);

            const next = stateManager.getNextTask();
            expect(next?.id).toBe(highPriority.id);
        });

        it('should list tasks with filters', () => {
            stateManager.createTask('Task 1');
            stateManager.createTask('Task 2');

            const tasks = stateManager.getTasks(TaskStatus.PENDING);
            expect(tasks).toHaveLength(2);
        });
    });

    describe('Agent state operations', () => {
        it('should get and update agent state', () => {
            const state = stateManager.getAgentState();
            expect(state.uptime).toBe(0);
            expect(state.tasksCompleted).toBe(0);

            stateManager.updateAgentState({
                uptime: 1000,
                tasksCompleted: 5,
            });

            const updated = stateManager.getAgentState();
            expect(updated.uptime).toBe(1000);
            expect(updated.tasksCompleted).toBe(5);
        });
    });
});
