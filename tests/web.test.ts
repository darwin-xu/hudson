import request from 'supertest';
import express from 'express';
import path from 'path';
import fs from 'fs';

// Get project root
const getProjectRoot = (): string => {
    let currentDir = process.cwd();
    if (fs.existsSync(path.join(currentDir, 'package.json'))) {
        return currentDir;
    }
    for (let i = 0; i < 10; i++) {
        currentDir = path.dirname(currentDir);
        if (fs.existsSync(path.join(currentDir, 'package.json'))) {
            try {
                const pkg = JSON.parse(
                    fs.readFileSync(path.join(currentDir, 'package.json'), 'utf8')
                );
                if (pkg.name === 'hudson') {
                    return currentDir;
                }
            } catch {
                continue;
            }
        }
    }
    return process.cwd();
};

// Define webRoot at module level for use in all tests
const webRoot = path.join(getProjectRoot(), 'src', 'web', 'public');

describe('Web UI Static Files', () => {
    let app: express.Application;

    beforeAll(() => {
        app = express();
        app.use(express.static(webRoot));
        app.get('/', (req, res) => {
            res.sendFile(path.join(webRoot, 'index.html'));
        });
    });

    describe('Static File Serving', () => {
        it('should serve index.html at root path', async () => {
            const response = await request(app).get('/');
            
            expect(response.status).toBe(200);
            expect(response.type).toBe('text/html');
            expect(response.text).toContain('Hudson');
            expect(response.text).toContain('AI Agent Dashboard');
        });

        it('should serve CSS file', async () => {
            const response = await request(app).get('/css/styles.css');
            
            expect(response.status).toBe(200);
            expect(response.type).toBe('text/css');
            expect(response.text).toContain(':root');
            expect(response.text).toContain('--primary-color');
        });

        it('should serve JavaScript files', async () => {
            const files = ['api.js', 'websocket.js', 'ui.js', 'app.js'];
            
            for (const file of files) {
                const response = await request(app).get(`/js/${file}`);
                expect(response.status).toBe(200);
                expect(response.type).toBe('application/javascript');
            }
        });

        it('should return 404 for non-existent files', async () => {
            const response = await request(app).get('/nonexistent.html');
            expect(response.status).toBe(404);
        });
    });

    describe('HTML Structure', () => {
        it('should contain agent status section', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('agent-status');
            expect(response.text).toContain('agent-uptime');
            expect(response.text).toContain('agent-completed');
            expect(response.text).toContain('agent-failed');
        });

        it('should contain task creation form', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('create-task-form');
            expect(response.text).toContain('task-description');
            expect(response.text).toContain('task-priority');
        });

        it('should contain tasks list section', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('tasks-list');
            expect(response.text).toContain('task-status-filter');
        });

        it('should contain logs section', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('logs-container');
            expect(response.text).toContain('log-level-filter');
        });

        it('should contain task detail modal', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('task-detail-modal');
            expect(response.text).toContain('task-detail-content');
        });

        it('should include all required JavaScript files', async () => {
            const response = await request(app).get('/');
            
            expect(response.text).toContain('js/api.js');
            expect(response.text).toContain('js/websocket.js');
            expect(response.text).toContain('js/ui.js');
            expect(response.text).toContain('js/app.js');
        });
    });
});

describe('API Client (api.js)', () => {
    it('should have API client file with required endpoints', async () => {
        const apiFilePath = path.join(webRoot, 'js', 'api.js');
        const content = fs.readFileSync(apiFilePath, 'utf8');

        // Check for API methods
        expect(content).toContain('createTask');
        expect(content).toContain('getTask');
        expect(content).toContain('getTasks');
        expect(content).toContain('getStatus');
        expect(content).toContain('getLogs');
        expect(content).toContain('healthCheck');

        // Check for proper endpoint paths
        expect(content).toContain('/api/tasks');
        expect(content).toContain('/api/status');
        expect(content).toContain('/api/logs');
        expect(content).toContain('/health');
    });
});

describe('WebSocket Client (websocket.js)', () => {
    it('should have WebSocket client with required functionality', async () => {
        const wsFilePath = path.join(webRoot, 'js', 'websocket.js');
        const content = fs.readFileSync(wsFilePath, 'utf8');

        // Check for WebSocket methods
        expect(content).toContain('connect');
        expect(content).toContain('disconnect');
        expect(content).toContain('on');
        expect(content).toContain('off');
        expect(content).toContain('emit');

        // Check for event handling
        expect(content).toContain('task:updated');
        expect(content).toContain('agent:state');
        expect(content).toContain('agent:error');

        // Check for reconnection logic
        expect(content).toContain('reconnect');
        expect(content).toContain('maxReconnectAttempts');
    });
});

describe('UI Module (ui.js)', () => {
    it('should have UI utilities with required methods', async () => {
        const uiFilePath = path.join(webRoot, 'js', 'ui.js');
        const content = fs.readFileSync(uiFilePath, 'utf8');

        // Check for UI methods
        expect(content).toContain('init');
        expect(content).toContain('setConnectionStatus');
        expect(content).toContain('updateAgentStatus');
        expect(content).toContain('renderTasks');
        expect(content).toContain('renderLogs');
        expect(content).toContain('showTaskDetail');
        expect(content).toContain('showToast');

        // Check for formatting utilities
        expect(content).toContain('formatUptime');
        expect(content).toContain('formatDate');
        expect(content).toContain('escapeHtml');
    });
});

describe('App Module (app.js)', () => {
    it('should have main app with required functionality', async () => {
        const appFilePath = path.join(webRoot, 'js', 'app.js');
        const content = fs.readFileSync(appFilePath, 'utf8');

        // Check for app class
        expect(content).toContain('HudsonApp');
        expect(content).toContain('init');

        // Check for event listeners setup
        expect(content).toContain('setupEventListeners');
        expect(content).toContain('setupWebSocket');

        // Check for data loading
        expect(content).toContain('loadInitialData');
        expect(content).toContain('loadStatus');
        expect(content).toContain('loadTasks');
        expect(content).toContain('loadLogs');

        // Check for task creation handler
        expect(content).toContain('handleCreateTask');

        // Check for polling
        expect(content).toContain('startPolling');
    });
});

describe('CSS Styles (styles.css)', () => {
    it('should have required style definitions', async () => {
        const cssFilePath = path.join(webRoot, 'css', 'styles.css');
        const content = fs.readFileSync(cssFilePath, 'utf8');

        // Check for CSS variables
        expect(content).toContain('--primary-color');
        expect(content).toContain('--success-color');
        expect(content).toContain('--error-color');
        expect(content).toContain('--bg-color');
        expect(content).toContain('--card-bg');

        // Check for component styles
        expect(content).toContain('.card');
        expect(content).toContain('.btn');
        expect(content).toContain('.task-item');
        expect(content).toContain('.log-entry');
        expect(content).toContain('.modal');
        expect(content).toContain('.toast');

        // Check for responsive design
        expect(content).toContain('@media');
    });
});
