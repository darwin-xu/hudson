export interface LLMMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface LLMToolCall {
    name: string;
    arguments: Record<string, unknown>;
}

export interface LLMResponse {
    content: string;
    toolCalls?: LLMToolCall[];
    finishReason: 'stop' | 'tool_calls' | 'length' | 'content_filter';
}

export interface LLMProvider {
    complete(messages: LLMMessage[], tools?: LLMTool[]): Promise<LLMResponse>;
    completeWithStructuredOutput<T>(
        messages: LLMMessage[],
        schema: Record<string, unknown>
    ): Promise<T>;
}

export interface LLMTool {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
}
