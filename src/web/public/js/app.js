/**
 * Main Application Entry Point
 */
document.addEventListener('DOMContentLoaded', () => {
    // Initialize UI
    UI.init();

    // Initialize app
    const app = new HudsonApp();
    app.init();
});

class HudsonApp {
    constructor() {
        this.pollInterval = null;
    }

    async init() {
        // Set up event listeners
        this.setupEventListeners();

        // Connect WebSocket
        this.setupWebSocket();

        // Load initial data
        await this.loadInitialData();

        // Start polling for status updates
        this.startPolling();
    }

    setupEventListeners() {
        // Create task form
        UI.elements.createTaskForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleCreateTask();
        });

        // Refresh tasks button
        UI.elements.refreshTasks.addEventListener('click', () => {
            this.loadTasks();
        });

        // Task status filter
        UI.elements.taskStatusFilter.addEventListener('change', () => {
            this.loadTasks();
        });

        // Refresh logs button
        UI.elements.refreshLogs.addEventListener('click', () => {
            this.loadLogs();
        });

        // Log level filter
        UI.elements.logLevelFilter.addEventListener('change', () => {
            this.loadLogs();
        });

        // Clear logs display
        UI.elements.clearLogs.addEventListener('click', () => {
            UI.elements.logsContainer.innerHTML = '<div class="empty-state">Logs cleared</div>';
        });

        // Modal close handlers
        UI.elements.closeModal.addEventListener('click', () => {
            UI.hideModal();
        });

        UI.elements.taskDetailModal.querySelector('.modal-overlay').addEventListener('click', () => {
            UI.hideModal();
        });

        // Escape key to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                UI.hideModal();
            }
        });
    }

    setupWebSocket() {
        wsClient.on('connected', () => {
            UI.setConnectionStatus(true);
            UI.showToast('Connected to agent', 'success');
        });

        wsClient.on('disconnected', () => {
            UI.setConnectionStatus(false);
            UI.showToast('Disconnected from agent', 'error');
        });

        wsClient.on('task:updated', (task) => {
            UI.updateTask(task);
            UI.showToast(`Task ${task.id.substring(0, 8)}... ${task.status}`, 'info');
        });

        wsClient.on('agent:state', (state) => {
            if (state.status) {
                UI.elements.agentCurrentStatus.textContent = state.status;
            }
            if (state.currentTaskId) {
                UI.elements.agentActiveTask.textContent = state.currentTaskId.substring(0, 8) + '...';
            } else {
                UI.elements.agentActiveTask.textContent = 'None';
            }
        });

        wsClient.on('agent:error', (error) => {
            UI.showToast(`Agent error: ${error.message}`, 'error');
        });

        // Connect to WebSocket
        wsClient.connect();
    }

    async loadInitialData() {
        try {
            await Promise.all([
                this.loadStatus(),
                this.loadTasks(),
                this.loadLogs(),
            ]);
        } catch (error) {
            console.error('Failed to load initial data:', error);
            UI.showToast('Failed to load data. Please check if the server is running.', 'error');
        }
    }

    async loadStatus() {
        try {
            const status = await api.getStatus();
            UI.updateAgentStatus(status);
        } catch (error) {
            console.error('Failed to load status:', error);
        }
    }

    async loadTasks() {
        try {
            const status = UI.elements.taskStatusFilter.value;
            const result = await api.getTasks(status);
            UI.renderTasks(result.tasks);
        } catch (error) {
            console.error('Failed to load tasks:', error);
            UI.elements.tasksList.innerHTML = '<div class="empty-state">Failed to load tasks</div>';
        }
    }

    async loadLogs() {
        try {
            const level = UI.elements.logLevelFilter.value;
            const result = await api.getLogs('', level);
            UI.renderLogs(result.logs);
        } catch (error) {
            console.error('Failed to load logs:', error);
            UI.elements.logsContainer.innerHTML = '<div class="empty-state">Failed to load logs</div>';
        }
    }

    async handleCreateTask() {
        const description = UI.elements.taskDescription.value.trim();
        const priority = parseInt(UI.elements.taskPriority.value);

        if (!description) {
            UI.showToast('Please enter a task description', 'error');
            return;
        }

        UI.setFormLoading(true);

        try {
            const task = await api.createTask(description, priority);
            UI.showToast('Task created successfully', 'success');
            
            // Clear form
            UI.elements.taskDescription.value = '';
            UI.elements.taskPriority.value = '0';

            // Refresh tasks list
            await this.loadTasks();
        } catch (error) {
            UI.showToast(`Failed to create task: ${error.message}`, 'error');
        } finally {
            UI.setFormLoading(false);
        }
    }

    startPolling() {
        // Poll for status updates every 10 seconds
        this.pollInterval = setInterval(() => {
            this.loadStatus();
        }, 10000);
    }

    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }
}
