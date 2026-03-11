/**
 * UI Utilities for Hudson Dashboard
 */
const UI = {
    // DOM element cache
    elements: {},

    init() {
        // Cache frequently used elements
        this.elements = {
            connectionStatus: document.getElementById('connection-status'),
            agentStatus: document.getElementById('agent-status'),
            agentCurrentStatus: document.getElementById('agent-current-status'),
            agentUptime: document.getElementById('agent-uptime'),
            agentCompleted: document.getElementById('agent-completed'),
            agentFailed: document.getElementById('agent-failed'),
            agentActiveTask: document.getElementById('agent-active-task'),
            agentConnected: document.getElementById('agent-connected'),
            createTaskForm: document.getElementById('create-task-form'),
            taskDescription: document.getElementById('task-description'),
            taskPriority: document.getElementById('task-priority'),
            tasksList: document.getElementById('tasks-list'),
            taskStatusFilter: document.getElementById('task-status-filter'),
            refreshTasks: document.getElementById('refresh-tasks'),
            logsContainer: document.getElementById('logs-container'),
            logLevelFilter: document.getElementById('log-level-filter'),
            refreshLogs: document.getElementById('refresh-logs'),
            clearLogs: document.getElementById('clear-logs'),
            taskDetailModal: document.getElementById('task-detail-modal'),
            taskDetailContent: document.getElementById('task-detail-content'),
            closeModal: document.getElementById('close-modal'),
            toastContainer: document.getElementById('toast-container'),
        };
    },

    // Connection status
    setConnectionStatus(connected) {
        const statusDot = this.elements.connectionStatus.querySelector('.status-dot');
        const statusText = this.elements.connectionStatus.querySelector('.status-text');

        statusDot.classList.remove('connected', 'disconnected');
        statusDot.classList.add(connected ? 'connected' : 'disconnected');
        statusText.textContent = connected ? 'Connected' : 'Disconnected';
    },

    // Agent status
    updateAgentStatus(status) {
        this.elements.agentCurrentStatus.textContent = status.activeTask ? 'Executing' : 'Idle';
        this.elements.agentUptime.textContent = this.formatUptime(status.uptime);
        this.elements.agentCompleted.textContent = status.tasksCompleted || 0;
        this.elements.agentFailed.textContent = status.tasksFailed || 0;
        this.elements.agentActiveTask.textContent = status.activeTask 
            ? status.activeTask.substring(0, 8) + '...' 
            : 'None';
        this.elements.agentConnected.textContent = status.connected ? 'Yes' : 'No';
    },

    // Format uptime
    formatUptime(ms) {
        if (!ms) return '--';
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    },

    // Format date
    formatDate(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleString();
    },

    // Render tasks list
    renderTasks(tasks) {
        if (!tasks || tasks.length === 0) {
            this.elements.tasksList.innerHTML = '<div class="empty-state">No tasks found</div>';
            return;
        }

        this.elements.tasksList.innerHTML = tasks.map(task => `
            <div class="task-item" data-task-id="${task.id}">
                <span class="task-status-badge ${task.status}">${task.status}</span>
                <div class="task-content">
                    <div class="task-description">${this.escapeHtml(task.description)}</div>
                    <div class="task-meta">
                        <span>ID: ${task.id.substring(0, 8)}...</span>
                        <span>Priority: ${task.priority}</span>
                        <span>Created: ${this.formatDate(task.createdAt)}</span>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click handlers
        this.elements.tasksList.querySelectorAll('.task-item').forEach(item => {
            item.addEventListener('click', () => {
                const taskId = item.dataset.taskId;
                this.showTaskDetail(taskId);
            });
        });
    },

    // Update single task in list
    updateTask(task) {
        const existingItem = this.elements.tasksList.querySelector(`[data-task-id="${task.id}"]`);
        
        if (existingItem) {
            // Update existing task
            const badge = existingItem.querySelector('.task-status-badge');
            badge.className = `task-status-badge ${task.status}`;
            badge.textContent = task.status;
        } else {
            // New task - refresh the list
            this.elements.refreshTasks.click();
        }
    },

    // Render logs
    renderLogs(logs) {
        if (!logs || logs.length === 0) {
            this.elements.logsContainer.innerHTML = '<div class="empty-state">No logs found</div>';
            return;
        }

        this.elements.logsContainer.innerHTML = logs.map(log => `
            <div class="log-entry">
                <span class="log-timestamp">${this.formatDate(log.timestamp)}</span>
                <span class="log-level ${log.level}">${log.level}</span>
                <span class="log-message">${this.escapeHtml(log.message)}</span>
            </div>
        `).join('');
    },

    // Show task detail modal
    async showTaskDetail(taskId) {
        try {
            const task = await api.getTask(taskId);
            
            this.elements.taskDetailContent.innerHTML = `
                <div class="detail-row">
                    <span class="detail-label">ID</span>
                    <span class="detail-value">${task.id}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Status</span>
                    <span class="detail-value">
                        <span class="task-status-badge ${task.status}">${task.status}</span>
                    </span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Priority</span>
                    <span class="detail-value">${task.priority}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Description</span>
                    <span class="detail-value">${this.escapeHtml(task.description)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Retries</span>
                    <span class="detail-value">${task.retries}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Created</span>
                    <span class="detail-value">${this.formatDate(task.createdAt)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Updated</span>
                    <span class="detail-value">${this.formatDate(task.updatedAt)}</span>
                </div>
                ${task.result ? `
                <div class="detail-row">
                    <span class="detail-label">Result</span>
                    <span class="detail-value"><pre>${this.escapeHtml(task.result)}</pre></span>
                </div>
                ` : ''}
                ${task.error ? `
                <div class="detail-row">
                    <span class="detail-label">Error</span>
                    <span class="detail-value" style="color: var(--error-color);">${this.escapeHtml(task.error)}</span>
                </div>
                ` : ''}
            `;

            this.elements.taskDetailModal.classList.add('active');
        } catch (error) {
            this.showToast(`Failed to load task: ${error.message}`, 'error');
        }
    },

    // Hide modal
    hideModal() {
        this.elements.taskDetailModal.classList.remove('active');
    },

    // Toast notifications
    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;

        this.elements.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 5000);
    },

    // Escape HTML
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // Set form loading state
    setFormLoading(loading) {
        const form = this.elements.createTaskForm;
        const btnText = form.querySelector('.btn-text');
        const btnLoading = form.querySelector('.btn-loading');
        const submitBtn = form.querySelector('button[type="submit"]');

        submitBtn.disabled = loading;
        btnText.style.display = loading ? 'none' : 'inline';
        btnLoading.style.display = loading ? 'inline' : 'none';
    },
};
