import { withRetry, ErrorType, RetryableError } from '../src/utils/retry';

describe('Retry utilities', () => {
    describe('withRetry', () => {
        it('should succeed on first attempt', async () => {
            const fn = jest.fn().mockResolvedValue('success');

            const result = await withRetry(fn, {
                maxRetries: 3,
                baseDelayMs: 100,
            });

            expect(result).toBe('success');
            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('should retry on transient errors', async () => {
            const fn = jest
                .fn()
                .mockRejectedValueOnce(
                    new RetryableError('timeout', ErrorType.TRANSIENT)
                )
                .mockResolvedValue('success');

            const result = await withRetry(fn, {
                maxRetries: 3,
                baseDelayMs: 10,
                jitter: false,
            });

            expect(result).toBe('success');
            expect(fn).toHaveBeenCalledTimes(2);
        });

        it('should not retry on permanent errors', async () => {
            const fn = jest
                .fn()
                .mockRejectedValue(new RetryableError('invalid', ErrorType.PERMANENT));

            await expect(
                withRetry(fn, {
                    maxRetries: 3,
                    baseDelayMs: 10,
                })
            ).rejects.toThrow('invalid');

            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('should exhaust retries', async () => {
            const fn = jest
                .fn()
                .mockRejectedValue(new RetryableError('timeout', ErrorType.TRANSIENT));

            await expect(
                withRetry(fn, {
                    maxRetries: 2,
                    baseDelayMs: 10,
                    jitter: false,
                })
            ).rejects.toThrow('timeout');

            expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
        });
    });
});
