/**
 * API Client for Hudson Agent
 */
class ApiClient {
    constructor(baseUrl = '') {
        this.baseUrl = baseUrl;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
            ...options,
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `HTTP ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error(`API Error: ${endpoint}`, error);
            throw error;
        }
    }

    // Task endpoints
    async createTask(description, priority = 0) {
        return this.request('/api/tasks', {
            method: 'POST',
            body: JSON.stringify({ description, priority }),
        });
    }

    async getTask(id) {
        return this.request(`/api/tasks/${id}`);
    }

    async getTasks(status = '', limit = 100, offset = 0) {
        const params = new URLSearchParams();
        if (status) params.set('status', status);
        params.set('limit', limit.toString());
        params.set('offset', offset.toString());
        return this.request(`/api/tasks?${params}`);
    }

    // Status endpoint
    async getStatus() {
        return this.request('/api/status');
    }

    // Logs endpoint
    async getLogs(taskId = '', level = '', limit = 100) {
        const params = new URLSearchParams();
        if (taskId) params.set('taskId', taskId);
        if (level) params.set('level', level);
        params.set('limit', limit.toString());
        return this.request(`/api/logs?${params}`);
    }

    // Health check
    async healthCheck() {
        return this.request('/health');
    }
}

// Export singleton instance
const api = new ApiClient();
