import { Agent } from '../src/agent/agent';
import { StateManager, TaskStatus } from '../src/agent/state';
import { MCPClient } from '../src/mcp/client';
import { OpenAIProvider } from '../src/llm/openai';

// Mock dependencies
jest.mock('../src/agent/state');
jest.mock('../src/mcp/client');
jest.mock('../src/llm/openai');

describe('Agent', () => {
    let agent: Agent;
    let mockStateManager: jest.Mocked<StateManager>;
    let mockMCPClient: jest.Mocked<MCPClient>;
    let mockLLMProvider: jest.Mocked<OpenAIProvider>;

    beforeEach(() => {
        // Setup mocks
        mockStateManager = {
            getNextTask: jest.fn(),
            updateTask: jest.fn(),
            updateAgentState: jest.fn(),
            getAgentState: jest.fn().mockReturnValue({
                uptime: 0,
                tasksCompleted: 0,
                tasksFailed: 0,
                lastHeartbeat: Date.now(),
            }),
            getTask: jest.fn(),
            close: jest.fn(),
        } as any;

        mockMCPClient = {
            connect: jest.fn().mockResolvedValue(undefined),
            isConnected: jest.fn().mockReturnValue(true),
            getAvailableTools: jest.fn().mockReturnValue([
                {
                    name: 'test_tool',
                    description: 'A test tool',
                    parameters: {},
                },
            ]),
            executeTool: jest.fn().mockResolvedValue({
                success: true,
                result: 'test result',
            }),
            disconnect: jest.fn().mockResolvedValue(undefined),
        } as any;

        mockLLMProvider = {
            complete: jest.fn().mockResolvedValue({
                content: 'Test response',
                finishReason: 'stop',
            }),
        } as any;

        (StateManager as jest.MockedClass<typeof StateManager>).mockImplementation(
            () => mockStateManager
        );
        (MCPClient as jest.MockedClass<typeof MCPClient>).mockImplementation(() => mockMCPClient);
        (OpenAIProvider as jest.MockedClass<typeof OpenAIProvider>).mockImplementation(
            () => mockLLMProvider
        );

        agent = new Agent();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('start', () => {
        it('should connect to MCP and start event loop', async () => {
            mockStateManager.getNextTask.mockReturnValue(undefined);

            // Start agent in background
            const startPromise = agent.start();

            // Wait a bit for initialization
            await new Promise((resolve) => setTimeout(resolve, 100));

            // Stop agent
            await agent.stop();

            expect(mockMCPClient.connect).toHaveBeenCalled();
            expect(mockStateManager.getNextTask).toHaveBeenCalled();
        });

        it('should throw if MCP connection fails', async () => {
            mockMCPClient.connect.mockRejectedValue(new Error('Connection failed'));

            await expect(agent.start()).rejects.toThrow();
        });

        it('should throw if MCP not connected', async () => {
            mockMCPClient.isConnected.mockReturnValue(false);

            await expect(agent.start()).rejects.toThrow('Failed to connect to MCP servers');
        });
    });

    describe('stop', () => {
        it('should disconnect MCP and close state manager', async () => {
            await agent.stop();

            expect(mockMCPClient.disconnect).toHaveBeenCalled();
            expect(mockStateManager.close).toHaveBeenCalled();
        });
    });

    describe('getState', () => {
        it('should return agent state', () => {
            const state = agent.getState();

            expect(state).toHaveProperty('uptime');
            expect(state).toHaveProperty('tasksCompleted');
            expect(state).toHaveProperty('tasksFailed');
            expect(state).toHaveProperty('connected');
        });
    });

    describe('event handling', () => {
        it('should emit task events', (done) => {
            agent.eventBus.on('task:started', (task) => {
                expect(task).toBeDefined();
                done();
            });

            // Trigger event
            agent.eventBus.emit('task:started', {
                id: '123',
                description: 'Test',
                status: TaskStatus.EXECUTING,
                priority: 0,
                retries: 0,
                createdAt: Date.now(),
                updatedAt: Date.now(),
            });
        });
    });
});
