export interface RetryOptions {
    maxRetries: number;
    baseDelayMs: number;
    maxDelayMs?: number;
    jitter?: boolean;
}

export enum ErrorType {
    TRANSIENT = 'transient',
    PERMANENT = 'permanent',
}

export class RetryableError extends Error {
    constructor(
        message: string,
        public readonly type: ErrorType,
        public readonly retryAfterMs?: number
    ) {
        super(message);
        this.name = 'RetryableError';
    }
}

export async function withRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions
): Promise<T> {
    const { maxRetries, baseDelayMs, maxDelayMs = 60000, jitter = true } = options;
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error as Error;

            // Check if error is permanent
            if (error instanceof RetryableError && error.type === ErrorType.PERMANENT) {
                throw error;
            }

            // Last attempt exhausted
            if (attempt === maxRetries) {
                break;
            }

            // Calculate backoff delay
            const exponentialDelay = Math.min(
                baseDelayMs * Math.pow(2, attempt),
                maxDelayMs
            );
            const jitterValue = jitter ? Math.random() * 0.3 * exponentialDelay : 0;
            const delay = exponentialDelay + jitterValue;

            // Use custom retry delay if provided
            const finalDelay =
                error instanceof RetryableError && error.retryAfterMs
                    ? error.retryAfterMs
                    : delay;

            await sleep(finalDelay);
        }
    }

    throw lastError!;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function classifyError(error: Error): ErrorType {
    // Network/timeout errors are typically transient
    if (
        error.message.includes('ECONNREFUSED') ||
        error.message.includes('ETIMEDOUT') ||
        error.message.includes('timeout') ||
        error.message.includes('rate limit')
    ) {
        return ErrorType.TRANSIENT;
    }

    // Validation/authentication errors are permanent
    if (
        error.message.includes('invalid') ||
        error.message.includes('unauthorized') ||
        error.message.includes('forbidden')
    ) {
        return ErrorType.PERMANENT;
    }

    // Default to transient for unknown errors
    return ErrorType.TRANSIENT;
}
