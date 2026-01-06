import winston from 'winston';
import path from 'path';

// Get directory path (works in both ESM and CommonJS)
const getDirname = () => {
    if (typeof __dirname !== 'undefined') {
        return __dirname;
    }
    return process.cwd();
};

const logDir = getDirname();

export interface LogContext {
    taskId?: string;
    correlationId?: string;
    [key: string]: unknown;
}

class Logger {
    private logger: winston.Logger;

    constructor() {
        const logLevel = process.env.LOG_LEVEL || 'info';

        this.logger = winston.createLogger({
            level: logLevel,
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
            ),
            transports: [
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize(),
                        winston.format.printf(({ timestamp, level, message, ...meta }) => {
                            const metaStr = Object.keys(meta).length
                                ? ` ${JSON.stringify(meta)}`
                                : '';
                            return `${timestamp} [${level}]: ${message}${metaStr}`;
                        })
                    ),
                }),
                new winston.transports.File({
                    filename: path.join(logDir, '../../logs/error.log'),
                    level: 'error',
                    maxsize: 10485760, // 10MB
                    maxFiles: 10,
                }),
                new winston.transports.File({
                    filename: path.join(logDir, '../../logs/combined.log'),
                    maxsize: 10485760,
                    maxFiles: 10,
                }),
            ],
        });
    }

    info(message: string, context?: LogContext): void {
        this.logger.info(message, context);
    }

    error(message: string, error?: Error, context?: LogContext): void {
        this.logger.error(message, { ...context, error: error?.message, stack: error?.stack });
    }

    warn(message: string, context?: LogContext): void {
        this.logger.warn(message, context);
    }

    debug(message: string, context?: LogContext): void {
        this.logger.debug(message, context);
    }
}

export const logger = new Logger();
