# Hudson AI Agent - Design & Architecture

## Project Overview

Hudson is an autonomous AI agent that leverages LLMs and the Model Context Protocol (MCP) to execute tasks continuously and reliably. The agent operates with minimal human intervention, using LLM decision-making to orchestrate work through MCP-connected tools and services.

## Technology Stack

| Component | Technology | Version |
|-----------|------------|---------|
| Runtime | Node.js (ES2022 modules) | ≥18.0.0 |
| Language | TypeScript (strict mode) | 5.3.3 |
| LLM Provider | OpenAI SDK | 4.28.0 |
| Database | better-sqlite3 (synchronous API) | 12.5.0 |
| REST API | Express | 4.18.2 |
| WebSocket | ws | 8.16.0 |
| Event System | eventemitter3 | 5.0.1 |
| Logging | Winston (JSON format) | 3.11.0 |
| Configuration | dotenv + YAML | - |
| Testing | Jest + ts-jest | 29.7.0 |

## Architecture Principles

### LLM-Driven Execution

- The LLM is the decision engine, not just a chat interface. Every action decision flows through LLM inference.
- Prompts should be deterministic and context-aware, including system state and available capabilities.
- Use structured outputs (JSON schemas) for reliable LLM→agent communication.

### MCP (Model Context Protocol) Integration

- MCP servers provide tools and context to the agent via the MCP interface.
- Each MCP server should encapsulate a logical capability domain (e.g., file system, external APIs, database).
- Tool definitions must include clear descriptions and input schemas for LLM inference.
- Error responses from MCP tools should be captured and fed back to the LLM for recovery decisions.
- **Current Status**: MCP client is a placeholder implementation with mock tools; actual MCP protocol integration is TODO.

### Continuous & Relentless Execution

- Agent loops indefinitely with recovery patterns, not one-shot execution.
- Implement exponential backoff with jitter for transient failures.
- Persist agent state and work queue to survive restarts.
- Use heartbeat/health checks to detect stalled tasks.

## Key Workflows

### Agent Initialization

1. Load configuration (LLM endpoint, MCP server addresses, task queue)
2. Connect to all MCP servers and validate tool availability
3. Initialize persistent state store (local DB, Redis, etc.)
4. Start main event loop

### Task Execution Loop

1. Fetch next task from work queue (blocking or periodic poll)
2. Build LLM context: task description + current agent state + available tools
3. Call LLM with structured prompt requesting action (tool call, skip, error)
4. Execute returned tool via MCP server
5. Capture result and update agent state
6. Repeat until task terminal state reached

### Error Handling & Resilience

- Wrap all MCP calls in try-catch; classify errors as transient vs. permanent
- On transient error: increment retry counter, add backoff delay, re-queue task
- On permanent error: log context, alert (if configured), mark task as failed
- For LLM inference failures: use fallback behaviors or escalate to human review

## Conventions

### Prompting

- Always include `<system_state>` block with current agent status, active tasks, and resource constraints.
- Tool definitions in prompts must match MCP server schema exactly.
- Use few-shot examples for non-obvious task types.
- Include negative examples ("Don't call tool X for Y reason").

### State Management

- Store agent state in better-sqlite3 (synchronous API for simpler control flow).
- Database is stored locally at `data/hudson.db` (configurable via `config.yaml`).
- Schema: 
  - `tasks` (id, description, status, priority, result, error, retries, created_at, updated_at)
  - `agent_state` (id=1, current_task_id, uptime, tasks_completed, tasks_failed, last_heartbeat)
  - `logs` (id, task_id, correlation_id, level, message, metadata, timestamp)
- Ensure idempotent tool execution; de-duplicate requests based on task+tool_call hash.

### Logging & Observability

- Log all LLM requests/responses (redact sensitive data) with timestamp and task_id.
- Log MCP tool calls and results with duration and error details.
- Use structured logging (JSON) for parsing and aggregation.
- Include `correlation_id` in all logs for cross-component tracing.

### MCP Tool Definitions

- Name: `snake_case`, descriptive (e.g., `fetch_file_contents`, `list_directory`)
- Description: One-line purpose, one-line example usage.
- Input schema: JSON Schema with required fields marked; validate server-side.
- Output: Always return structured data; errors should include `error_code` and `details`.

## Project Structure

```
hudson/
├── .github/
│   └── copilot-instructions.md   # AI coding agent guidelines
├── docs/
│   └── DESIGN.md                 # This design document
├── src/
│   ├── index.ts                  # Entry point
│   ├── agent/
│   │   ├── agent.ts              # Agent class with event loop and LLM integration
│   │   └── state.ts              # StateManager with better-sqlite3, Task/AgentState/LogEntry
│   ├── mcp/
│   │   └── client.ts             # MCPClient (placeholder with mock tools)
│   ├── llm/
│   │   ├── openai.ts             # OpenAIProvider with retry logic
│   │   ├── providers.ts          # LLMProvider interface, LLMMessage, LLMResponse, LLMTool
│   │   └── schemas.ts            # TaskActionSchema, AgentStateSchema for structured outputs
│   ├── api/
│   │   ├── server.ts             # Express server with middleware, routes, and static files
│   │   ├── websocket.ts          # WebSocketManager for real-time updates
│   │   └── routes/
│   │       ├── tasks.ts          # POST /api/tasks, GET /api/tasks, GET /api/tasks/:id
│   │       ├── status.ts         # GET /api/status
│   │       └── logs.ts           # GET /api/logs
│   ├── web/
│   │   └── public/               # Web UI static files
│   │       ├── index.html        # Main dashboard HTML
│   │       ├── css/
│   │       │   └── styles.css    # Dashboard styles (dark theme)
│   │       └── js/
│   │           ├── api.js        # REST API client
│   │           ├── websocket.js  # WebSocket client with reconnection
│   │           ├── ui.js         # UI rendering utilities
│   │           └── app.js        # Main application entry point
│   └── utils/
│       ├── config.ts             # YAML + env config loading
│       ├── logger.ts             # Winston JSON logger with correlation IDs
│       └── retry.ts              # withRetry, RetryableError, ErrorType, classifyError
├── tests/
│   ├── agent.test.ts
│   ├── config.test.ts
│   ├── llm.test.ts
│   ├── logger.test.ts
│   ├── mcp.test.ts
│   ├── retry.test.ts
│   ├── state.test.ts
│   └── web.test.ts               # Web UI tests
├── data/                         # SQLite database files (gitignored)
├── logs/                         # Log files (gitignored)
├── dist/                         # Compiled JavaScript output
├── .env.example                  # Environment variable template
├── config.yaml                   # Runtime configuration
├── package.json
├── tsconfig.json
└── jest.config.js
```

## Web UI

Hudson includes a built-in web dashboard for managing tasks and monitoring agent status.

### Dashboard Features

**Agent Status Panel:**
- Real-time display of agent status (idle/executing)
- Uptime counter
- Completed and failed task counts
- Active task indicator
- MCP connection status

**Task Management:**
- Create new tasks with description and priority
- View task list with status filtering (all/pending/executing/completed/failed)
- Click tasks to view full details including result or error
- Real-time updates via WebSocket

**Logs Viewer:**
- View application logs with level filtering
- Auto-refresh and manual refresh options
- Clear display button

**Real-Time Updates:**
- WebSocket connection with automatic reconnection
- Toast notifications for task status changes
- Connection status indicator in header

### Frontend Architecture

**Files:**
- `index.html` - Main dashboard layout with all UI sections
- `css/styles.css` - Dark theme styling with CSS variables
- `js/api.js` - REST API client wrapper
- `js/websocket.js` - WebSocket client with reconnection logic
- `js/ui.js` - UI rendering utilities and DOM manipulation
- `js/app.js` - Main application class and event handling

**Design Principles:**
- Vanilla JavaScript (no framework dependencies)
- Dark theme with CSS custom properties
- Responsive grid layout
- Accessible form elements
- Toast notifications for user feedback

## REST API Layer

The API layer is fully implemented with Express and WebSocket support.

### API Endpoints

**Task Management:**

- `POST /api/tasks` - Create new task
    - Body: `{ description: string, priority?: number }`
    - Returns: Full Task object with id, status, timestamps
- `GET /api/tasks/:id` - Get task by ID
    - Returns: `{ id, description, status, priority, result, error, retries, createdAt, updatedAt }`
- `GET /api/tasks` - List tasks with filtering
    - Query: `?status=pending|executing|completed|failed&limit=100&offset=0`
    - Returns: `{ tasks: Task[], limit, offset, total }`

**Agent Status:**

- `GET /api/status` - Get agent state
    - Returns: `{ uptime, activeTask, tasksCompleted, tasksFailed, connected: boolean }`

**Logs:**

- `GET /api/logs` - Query logs
    - Query: `?taskId=xxx&level=info|warn|error&limit=100`
    - Returns: `{ logs: LogEntry[], limit }`

**Health Check:**

- `GET /health` - Simple health check
    - Returns: `{ status: "ok" }`

### WebSocket Events

Real-time updates via `/ws`:

- `task:updated` - Task status change (pending → executing → completed/failed)
- `agent:state` - Agent state snapshot `{ status: 'idle'|'executing', currentTaskId? }`
- `agent:error` - Critical agent error with message

**Client Subscribe Example:**

```typescript
const ws = new WebSocket('ws://localhost:3000/ws');
ws.onmessage = (event) => {
    const { type, payload } = JSON.parse(event.data);
    if (type === 'task:updated') {
        // Update UI with new task status
    }
};
```

### WebSocketManager Implementation

The WebSocketManager class handles:

- Client connection management with ping/pong keep-alive
- Broadcasting events to all connected clients
- Listening to Agent eventBus for state changes
- Sending initial agent state on client connection

### Agent Event System

The Agent uses eventemitter3 for event-driven communication with the API layer.

**Event Types (AgentEvents interface):**

```typescript
export interface AgentEvents {
    'task:started': (task: Task) => void;
    'task:completed': (task: Task) => void;
    'task:failed': (task: Task) => void;
    'task:updated': (task: Task) => void;
    'agent:error': (error: Error) => void;
    'agent:state': (state: { status: string; currentTaskId?: string }) => void;
}
```

**Implementation Pattern:**

```typescript
// Agent emits events
this.eventBus.emit('task:completed', completedTask);
this.eventBus.emit('agent:state', { status: 'idle' });

// WebSocketManager subscribes
this.agent.eventBus.on('task:completed', (task) => {
    this.broadcast({ type: 'task:updated', payload: task });
});
```

## Core Interfaces

### Task Interface

```typescript
export enum TaskStatus {
    PENDING = 'pending',
    EXECUTING = 'executing',
    COMPLETED = 'completed',
    FAILED = 'failed',
}

export interface Task {
    id: string;
    description: string;
    status: TaskStatus;
    priority: number;
    result?: string;
    error?: string;
    retries: number;
    createdAt: number;
    updatedAt: number;
}
```

### Agent State Interface

```typescript
export interface AgentState {
    currentTaskId?: string;
    uptime: number;
    tasksCompleted: number;
    tasksFailed: number;
    lastHeartbeat: number;
}
```

### LLM Provider Interface

```typescript
export interface LLMMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface LLMToolCall {
    name: string;
    arguments: Record<string, unknown>;
}

export interface LLMResponse {
    content: string;
    toolCalls?: LLMToolCall[];
    finishReason: 'stop' | 'tool_calls' | 'length' | 'content_filter';
}

export interface LLMProvider {
    complete(messages: LLMMessage[], tools?: LLMTool[]): Promise<LLMResponse>;
    completeWithStructuredOutput<T>(
        messages: LLMMessage[],
        schema: Record<string, unknown>
    ): Promise<T>;
}

export interface LLMTool {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
}
```

### MCP Client Interfaces

```typescript
export interface MCPTool {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}

export interface MCPToolResult {
    success: boolean;
    result?: unknown;
    error?: string;
}

export interface MCPServer {
    name: string;
    url: string;
}
```

### Error Handling Utilities

```typescript
export enum ErrorType {
    TRANSIENT = 'transient',  // Retry-able errors (network, rate limit)
    PERMANENT = 'permanent',  // Non-retry-able errors (validation, auth)
}

export class RetryableError extends Error {
    constructor(
        message: string,
        public readonly type: ErrorType,
        public readonly retryAfterMs?: number
    ) {
        super(message);
    }
}

export async function withRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions
): Promise<T>;

export function classifyError(error: Error): ErrorType;
```

## Configuration

### config.yaml Structure

```yaml
agent:
    maxRetries: 3              # Max retries before marking task as failed
    retryBackoffMs: 1000       # Base delay for exponential backoff
    taskPollIntervalMs: 5000   # Polling interval when no tasks
    healthCheckIntervalMs: 30000

llm:
    provider: openai
    maxTokens: 4096
    temperature: 0.7
    timeout: 60000             # LLM request timeout

mcp:
    servers: []                # Array of {name, url} for MCP servers
    connectionTimeout: 10000

api:
    port: 3000
    cors:
        enabled: true
        origins: ['http://localhost:3000']
    websocket:
        pingInterval: 30000    # Keep-alive ping interval

logging:
    level: info                # debug, info, warn, error
    format: json
    maxFiles: 10
    maxSize: 10485760          # 10MB per log file
```

### Environment Variables

Required environment variables (see `.env.example`):

- `OPENAI_API_KEY` - OpenAI API key for LLM provider
- `DATABASE_PATH` - Optional override for SQLite database path
- `LOG_LEVEL` - Optional override for logging level

## Critical Integration Points

### LLM ↔ MCP

- Always validate MCP tool responses before passing to next LLM call.
- Handle tool availability changes (MCP server restart); update tool list dynamically.

### Agent ↔ Work Queue

- Support multiple work sources (REST API, message queue, file watcher).
- Implement priority/priority-aging to prevent starvation.

### Observability

- Integrate structured logging to enable debugging long-running task chains.
- Optional: Add Datadog/New Relic instrumentation for production monitoring.

## Common Pitfalls to Avoid

- **Hardcoded tool calls**: Always infer tool usage from LLM, not hard-coded logic.
- **Infinite loops on transient errors**: Use bounded retry counters and circuit breakers.
- **State inconsistency**: Persist state atomically; use transactions for multi-step updates.
- **Prompt bloat**: Keep system prompts under 2000 tokens; use dynamic context loading.
- **Ignoring MCP errors**: Every MCP failure must be handled explicitly in agent logic.
