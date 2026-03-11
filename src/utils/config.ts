import fs from 'fs';
import path from 'path';
import yaml from 'yaml';
import dotenv from 'dotenv';

// Get project root by finding package.json
export const getProjectRoot = (): string => {
    let currentDir = process.cwd();
    
    // First try current directory
    if (fs.existsSync(path.join(currentDir, 'package.json'))) {
        return currentDir;
    }
    
    // Search up the directory tree
    for (let i = 0; i < 10; i++) {
        currentDir = path.dirname(currentDir);
        if (fs.existsSync(path.join(currentDir, 'package.json'))) {
            // Look for the package.json that contains "hudson" name
            try {
                const pkg = JSON.parse(
                    fs.readFileSync(path.join(currentDir, 'package.json'), 'utf8')
                );
                if (pkg.name === 'hudson') {
                    return currentDir;
                }
            } catch {
                // Continue searching
            }
        }
    }
    
    return process.cwd();
};

const projectRoot = getProjectRoot();

dotenv.config();

export interface Config {
    agent: {
        maxRetries: number;
        retryBackoffMs: number;
        taskPollIntervalMs: number;
        healthCheckIntervalMs: number;
    };
    llm: {
        provider: string;
        maxTokens: number;
        temperature: number;
        timeout: number;
    };
    mcp: {
        servers: Array<{
            name: string;
            url: string;
        }>;
        connectionTimeout: number;
    };
    api: {
        port: number;
        cors: {
            enabled: boolean;
            origins: string[];
        };
        websocket: {
            pingInterval: number;
        };
    };
    logging: {
        level: string;
        format: string;
        maxFiles: number;
        maxSize: number;
    };
    openai: {
        apiKey: string;
        model: string;
    };
    database: {
        path: string;
    };
}

class ConfigLoader {
    private config: Config;

    constructor() {
        this.config = this.loadConfig();
    }

    private loadConfig(): Config {
        const configPath = path.join(projectRoot, 'config.yaml');
        const configFile = fs.readFileSync(configPath, 'utf8');
        const baseConfig = yaml.parse(configFile);

        // Merge with environment variables
        return {
            ...baseConfig,
            openai: {
                apiKey: process.env.OPENAI_API_KEY || '',
                model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
            },
            database: {
                path: process.env.DB_PATH || './data/hudson.db',
            },
            api: {
                ...baseConfig.api,
                port: parseInt(process.env.PORT || '3000', 10),
            },
            logging: {
                ...baseConfig.logging,
                level: process.env.LOG_LEVEL || baseConfig.logging.level,
            },
        };
    }

    getConfig(): Config {
        return this.config;
    }

    validate(): void {
        if (!this.config.openai.apiKey) {
            throw new Error('OPENAI_API_KEY is required');
        }
    }
}

export { ConfigLoader };
export const configLoader = new ConfigLoader();
export const config = configLoader.getConfig();
