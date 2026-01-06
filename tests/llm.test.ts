import { OpenAIProvider } from '../src/llm/openai';
import { LLMMessage } from '../src/llm/providers';
import OpenAI from 'openai';

// Mock OpenAI
jest.mock('openai');

describe('OpenAIProvider', () => {
    let provider: OpenAIProvider;
    let mockCreate: jest.Mock;

    beforeEach(() => {
        // Use fake timers to speed up retry tests
        jest.useFakeTimers();

        mockCreate = jest.fn();
        (OpenAI as jest.MockedClass<typeof OpenAI>).mockImplementation(
            () =>
                ({
                    chat: {
                        completions: {
                            create: mockCreate,
                        },
                    },
                }) as any
        );

        provider = new OpenAIProvider();
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.useRealTimers();
    });

    describe('complete', () => {
        it('should complete without tools', async () => {
            mockCreate.mockResolvedValue({
                choices: [
                    {
                        message: {
                            content: 'Test response',
                        },
                        finish_reason: 'stop',
                    },
                ],
            });

            const messages: LLMMessage[] = [{ role: 'user', content: 'Test prompt' }];

            const result = await provider.complete(messages);

            expect(result.content).toBe('Test response');
            expect(result.finishReason).toBe('stop');
            expect(result.toolCalls).toBeUndefined();
        });

        it('should complete with tool calls', async () => {
            mockCreate.mockResolvedValue({
                choices: [
                    {
                        message: {
                            content: '',
                            tool_calls: [
                                {
                                    function: {
                                        name: 'test_tool',
                                        arguments: '{"arg1": "value1"}',
                                    },
                                },
                            ],
                        },
                        finish_reason: 'tool_calls',
                    },
                ],
            });

            const messages: LLMMessage[] = [{ role: 'user', content: 'Test prompt' }];
            const tools = [
                {
                    name: 'test_tool',
                    description: 'A test tool',
                    parameters: {},
                },
            ];

            const result = await provider.complete(messages, tools);

            expect(result.finishReason).toBe('tool_calls');
            expect(result.toolCalls).toHaveLength(1);
            expect(result.toolCalls?.[0].name).toBe('test_tool');
            expect(result.toolCalls?.[0].arguments).toEqual({ arg1: 'value1' });
        });

        it('should retry on transient errors', async () => {
            mockCreate.mockRejectedValueOnce(new Error('rate_limit exceeded')).mockResolvedValue({
                choices: [
                    {
                        message: { content: 'Success' },
                        finish_reason: 'stop',
                    },
                ],
            });

            const messages: LLMMessage[] = [{ role: 'user', content: 'Test' }];

            const resultPromise = provider.complete(messages);

            // Fast-forward through all timers
            await jest.runAllTimersAsync();

            const result = await resultPromise;

            expect(result.content).toBe('Success');
            expect(mockCreate).toHaveBeenCalledTimes(2);
        }, 10000); // 10 second timeout for retry test
    });

    describe('completeWithStructuredOutput', () => {
        it('should parse JSON response', async () => {
            mockCreate.mockResolvedValue({
                choices: [
                    {
                        message: {
                            content: '{"result": "test", "count": 42}',
                        },
                        finish_reason: 'stop',
                    },
                ],
            });

            const messages: LLMMessage[] = [{ role: 'user', content: 'Generate JSON' }];
            const schema = {
                type: 'object',
                properties: {
                    result: { type: 'string' },
                    count: { type: 'number' },
                },
            };

            const result = await provider.completeWithStructuredOutput(messages, schema);

            expect(result).toEqual({ result: 'test', count: 42 });
        });
    });
});
