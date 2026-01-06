export interface TaskActionSchema {
    action: 'execute_tool' | 'complete' | 'skip' | 'error';
    toolName?: string;
    toolArguments?: Record<string, unknown>;
    result?: string;
    errorMessage?: string;
}

export interface AgentStateSchema {
    status: 'idle' | 'executing' | 'error';
    currentTaskId?: string;
    uptime: number;
    tasksCompleted: number;
    tasksFailed: number;
}
