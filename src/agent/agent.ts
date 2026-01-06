import { EventEmitter } from 'eventemitter3';
import { LLMProvider, LLMMessage } from '../llm/providers.js';
import { OpenAIProvider } from '../llm/openai.js';
import { MCPClient } from '../mcp/client.js';
import { StateManager, Task, TaskStatus } from './state.js';
import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { classifyError, ErrorType } from '../utils/retry.js';
import { TaskActionSchema } from '../llm/schemas.js';

export interface AgentEvents {
    'task:started': (task: Task) => void;
    'task:completed': (task: Task) => void;
    'task:failed': (task: Task) => void;
    'task:updated': (task: Task) => void;
    'agent:error': (error: Error) => void;
    'agent:state': (state: { status: string; currentTaskId?: string }) => void;
}

export class Agent {
    private llm: LLMProvider;
    private mcp: MCPClient;
    private state: StateManager;
    private running: boolean;
    private startTime: number;
    public eventBus: EventEmitter<AgentEvents>;

    constructor() {
        this.llm = new OpenAIProvider();
        this.mcp = new MCPClient(config.mcp.servers);
        this.state = new StateManager();
        this.running = false;
        this.startTime = Date.now();
        this.eventBus = new EventEmitter();
    }

    async start(): Promise<void> {
        logger.info('Starting agent');

        // Connect to MCP servers
        await this.mcp.connect();

        if (!this.mcp.isConnected()) {
            throw new Error('Failed to connect to MCP servers');
        }

        this.running = true;
        this.eventBus.emit('agent:state', { status: 'idle' });

        // Start main event loop
        await this.eventLoop();
    }

    async stop(): Promise<void> {
        logger.info('Stopping agent');
        this.running = false;

        await this.mcp.disconnect();
        this.state.close();
    }

    private async eventLoop(): Promise<void> {
        while (this.running) {
            try {
                // Update uptime
                const uptime = Date.now() - this.startTime;
                this.state.updateAgentState({ uptime });

                // Get next task
                const task = this.state.getNextTask();

                if (!task) {
                    // No tasks, wait and continue
                    await this.sleep(config.agent.taskPollIntervalMs);
                    continue;
                }

                // Execute task
                await this.executeTask(task);
            } catch (error) {
                const err = error as Error;
                logger.error('Agent event loop error', err);
                this.eventBus.emit('agent:error', err);

                // Wait before continuing
                await this.sleep(config.agent.retryBackoffMs);
            }
        }
    }

    private async executeTask(task: Task): Promise<void> {
        const correlationId = crypto.randomUUID();
        logger.info('Executing task', { taskId: task.id, correlationId });

        // Update state
        this.state.updateTask(task.id, { status: TaskStatus.EXECUTING });
        this.state.updateAgentState({ currentTaskId: task.id });

        const updatedTask = this.state.getTask(task.id)!;
        this.eventBus.emit('task:started', updatedTask);
        this.eventBus.emit('agent:state', { status: 'executing', currentTaskId: task.id });

        try {
            // Build system prompt with current context
            const systemPrompt = this.buildSystemPrompt(task);

            // Get available MCP tools
            const tools = this.mcp.getAvailableTools();

            // Ask LLM what to do
            const messages: LLMMessage[] = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: task.description },
            ];

            const response = await this.llm.complete(messages, tools);

            // Process LLM response
            if (response.toolCalls && response.toolCalls.length > 0) {
                // Execute tool call
                const toolCall = response.toolCalls[0];
                const result = await this.mcp.executeTool(toolCall.name, toolCall.arguments);

                if (result.success) {
                    // Task completed successfully
                    this.state.updateTask(task.id, {
                        status: TaskStatus.COMPLETED,
                        result: JSON.stringify(result.result),
                    });

                    const agentState = this.state.getAgentState();
                    this.state.updateAgentState({
                        currentTaskId: undefined,
                        tasksCompleted: agentState.tasksCompleted + 1,
                    });

                    const completedTask = this.state.getTask(task.id)!;
                    this.eventBus.emit('task:completed', completedTask);
                    logger.info('Task completed', { taskId: task.id });
                } else {
                    throw new Error(result.error || 'Tool execution failed');
                }
            } else {
                // LLM decided to complete without tool call
                this.state.updateTask(task.id, {
                    status: TaskStatus.COMPLETED,
                    result: response.content,
                });

                const agentState = this.state.getAgentState();
                this.state.updateAgentState({
                    currentTaskId: undefined,
                    tasksCompleted: agentState.tasksCompleted + 1,
                });

                const completedTask = this.state.getTask(task.id)!;
                this.eventBus.emit('task:completed', completedTask);
                logger.info('Task completed', { taskId: task.id });
            }

            this.eventBus.emit('agent:state', { status: 'idle' });
        } catch (error) {
            const err = error as Error;
            logger.error('Task execution failed', err, { taskId: task.id, correlationId });

            // Classify error
            const errorType = classifyError(err);

            if (errorType === ErrorType.TRANSIENT && task.retries < config.agent.maxRetries) {
                // Re-queue for retry
                this.state.updateTask(task.id, {
                    status: TaskStatus.PENDING,
                    retries: task.retries + 1,
                    error: err.message,
                });

                const retriedTask = this.state.getTask(task.id)!;
                this.eventBus.emit('task:updated', retriedTask);
                logger.warn('Task will be retried', {
                    taskId: task.id,
                    retries: task.retries + 1,
                });
            } else {
                // Permanent failure or max retries exceeded
                this.state.updateTask(task.id, {
                    status: TaskStatus.FAILED,
                    error: err.message,
                });

                const agentState = this.state.getAgentState();
                this.state.updateAgentState({
                    currentTaskId: undefined,
                    tasksFailed: agentState.tasksFailed + 1,
                });

                const failedTask = this.state.getTask(task.id)!;
                this.eventBus.emit('task:failed', failedTask);
                logger.error('Task failed permanently', err, { taskId: task.id });
            }

            this.eventBus.emit('agent:state', { status: 'idle' });
        }
    }

    private buildSystemPrompt(task: Task): string {
        const agentState = this.state.getAgentState();
        const tools = this.mcp.getAvailableTools();

        return `You are an autonomous AI agent. Your task is to analyze the user's request and decide which tool to use to complete it.

<system_state>
Status: Executing task
Current Task ID: ${task.id}
Uptime: ${agentState.uptime}ms
Tasks Completed: ${agentState.tasksCompleted}
Tasks Failed: ${agentState.tasksFailed}
</system_state>

<available_tools>
${tools.map((t) => `- ${t.name}: ${t.description}`).join('\n')}
</available_tools>

<instructions>
1. Analyze the user's request carefully
2. Choose the most appropriate tool from the available tools
3. Provide the tool name and arguments in your response
4. If the task can be completed without a tool, just provide the answer directly
5. If the task is unclear or impossible, explain why
</instructions>

Respond by calling the appropriate tool or providing a direct answer.`;
    }

    private sleep(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    // Public methods for API
    getState() {
        const dbState = this.state.getAgentState();
        return {
            uptime: Date.now() - this.startTime,
            activeTask: dbState.currentTaskId,
            tasksCompleted: dbState.tasksCompleted,
            tasksFailed: dbState.tasksFailed,
            connected: this.mcp.isConnected(),
        };
    }
}
