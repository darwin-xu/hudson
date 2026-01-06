import { logger } from '../src/utils/logger';
import winston from 'winston';

// Mock winston
jest.mock('winston', () => {
    const mockLogger = {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn(),
    };

    return {
        createLogger: jest.fn(() => mockLogger),
        format: {
            combine: jest.fn(),
            timestamp: jest.fn(),
            errors: jest.fn(),
            json: jest.fn(),
            colorize: jest.fn(),
            printf: jest.fn(),
        },
        transports: {
            Console: jest.fn(),
            File: jest.fn(),
        },
    };
});

describe('Logger', () => {
    let mockLogger: any;

    beforeEach(() => {
        mockLogger = (winston.createLogger as jest.Mock)();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should log info messages', () => {
        logger.info('Test message', { key: 'value' });
        expect(mockLogger.info).toHaveBeenCalledWith('Test message', {
            key: 'value',
        });
    });

    it('should log error messages with error object', () => {
        const error = new Error('Test error');
        logger.error('Error occurred', error, { taskId: '123' });

        expect(mockLogger.error).toHaveBeenCalledWith('Error occurred', {
            taskId: '123',
            error: 'Test error',
            stack: error.stack,
        });
    });

    it('should log warn messages', () => {
        logger.warn('Warning message');
        expect(mockLogger.warn).toHaveBeenCalledWith('Warning message', undefined);
    });

    it('should log debug messages', () => {
        logger.debug('Debug info', { data: 42 });
        expect(mockLogger.debug).toHaveBeenCalledWith('Debug info', { data: 42 });
    });
});
