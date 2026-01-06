import OpenAI from 'openai';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import {
    LLMProvider,
    LLMMessage,
    LLMResponse,
    LLMTool,
    LLMToolCall,
} from './providers.js';
import { withRetry, ErrorType, RetryableError } from '../utils/retry.js';

export class OpenAIProvider implements LLMProvider {
    private client: OpenAI;
    private model: string;

    constructor() {
        this.client = new OpenAI({
            apiKey: config.openai.apiKey,
        });
        this.model = config.openai.model;
    }

    async complete(messages: LLMMessage[], tools?: LLMTool[]): Promise<LLMResponse> {
        return withRetry(
            async () => {
                try {
                    const completion = await this.client.chat.completions.create({
                        model: this.model,
                        messages: messages.map((msg) => ({
                            role: msg.role,
                            content: msg.content,
                        })),
                        tools: tools?.map((tool) => ({
                            type: 'function' as const,
                            function: {
                                name: tool.name,
                                description: tool.description,
                                parameters: tool.parameters,
                            },
                        })),
                        temperature: config.llm.temperature,
                        max_tokens: config.llm.maxTokens,
                    });

                    const choice = completion.choices[0];
                    const toolCalls: LLMToolCall[] | undefined = choice.message.tool_calls?.map(
                        (tc) => ({
                            name: tc.function.name,
                            arguments: JSON.parse(tc.function.arguments),
                        })
                    );

                    return {
                        content: choice.message.content || '',
                        toolCalls,
                        finishReason: choice.finish_reason as LLMResponse['finishReason'],
                    };
                } catch (error) {
                    const err = error as Error;
                    logger.error('OpenAI completion failed', err);

                    // Classify error for retry logic
                    if (err.message.includes('rate_limit')) {
                        throw new RetryableError(
                            'Rate limit exceeded',
                            ErrorType.TRANSIENT,
                            60000
                        );
                    }

                    throw new RetryableError(err.message, ErrorType.TRANSIENT);
                }
            },
            {
                maxRetries: config.agent.maxRetries,
                baseDelayMs: config.agent.retryBackoffMs,
            }
        );
    }

    async completeWithStructuredOutput<T>(
        messages: LLMMessage[],
        schema: Record<string, unknown>
    ): Promise<T> {
        return withRetry(
            async () => {
                try {
                    const completion = await this.client.chat.completions.create({
                        model: this.model,
                        messages: messages.map((msg) => ({
                            role: msg.role,
                            content: msg.content,
                        })),
                        response_format: {
                            type: 'json_schema',
                            json_schema: {
                                name: 'response',
                                schema: schema,
                                strict: true,
                            },
                        },
                        temperature: config.llm.temperature,
                        max_tokens: config.llm.maxTokens,
                    });

                    const content = completion.choices[0].message.content || '{}';
                    return JSON.parse(content) as T;
                } catch (error) {
                    const err = error as Error;
                    logger.error('OpenAI structured completion failed', err);
                    throw new RetryableError(err.message, ErrorType.TRANSIENT);
                }
            },
            {
                maxRetries: config.agent.maxRetries,
                baseDelayMs: config.agent.retryBackoffMs,
            }
        );
    }
}
