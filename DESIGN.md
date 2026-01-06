# Hudson AI Agent - Design & Architecture

## Project Overview

Hudson is an autonomous AI agent that leverages LLMs and the Model Context Protocol (MCP) to execute tasks continuously and reliably. The agent operates with minimal human intervention, using LLM decision-making to orchestrate work through MCP-connected tools and services.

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

- Store agent state in a single source of truth (e.g., local SQLite, PostgreSQL).
- Schema: `tasks` (id, status, retries, last_error), `agent_state` (current_task, tool_queue, uptime), `logs` (timestamp, level, message).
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
├── .github/copilot-instructions.md
├── DESIGN.md (this file)
├── src/
│   ├── agent/
│   │   ├── agent.ts              # Agent event loop
│   │   ├── state.ts              # State persistence layer
│   │   └── prompts.ts            # LLM prompt builders
│   ├── mcp/
│   │   ├── client.ts             # MCP client wrapper
│   │   └── tools/                # MCP tool definitions
│   ├── llm/
│   │   ├── openai.ts             # OpenAI client wrapper
│   │   ├── providers.ts          # Abstract provider interface (extensible)
│   │   └── schemas.ts            # Output schemas for structured inference
│   ├── api/
│   │   ├── server.ts             # Express/Fastify server
│   │   ├── routes/
│   │   │   ├── tasks.ts          # POST /tasks, GET /tasks/:id
│   │   │   ├── status.ts         # GET /status
│   │   │   └── logs.ts           # GET /logs
│   │   └── websocket.ts          # WebSocket handler for live updates
│   ├── web/
│   │   ├── public/               # Static assets
│   │   ├── src/
│   │   │   ├── components/       # React/Vue/Svelte components
│   │   │   ├── pages/
│   │   │   └── utils/            # Frontend utilities
│   │   └── package.json
│   └── utils/
│       ├── logger.ts
│       ├── retry.ts              # Exponential backoff utilities
│       └── config.ts
├── tests/
│   ├── agent.test.ts
│   ├── mcp.test.ts
│   └── api.test.ts
├── .env.example                  # Configuration template
├── config.yaml                   # Runtime configuration
└── package.json
```

## Web UI & API Layer

### REST API Endpoints

**Task Management:**

- `POST /api/tasks` - Submit new task
    - Body: `{ description: string, priority?: number }`
    - Returns: `{ taskId: string, status: "pending" }`
- `GET /api/tasks/:id` - Get task details
    - Returns: `{ id, description, status, result, error, createdAt, updatedAt, retries }`
- `GET /api/tasks` - List all tasks (with filters)
    - Query: `?status=pending&limit=10&offset=0`

**Agent Status:**

- `GET /api/status` - Agent health and current state
    - Returns: `{ uptime, activeTask, tasksCompleted, tasksFailedReenqueue, connected: boolean }`

**Logs:**

- `GET /api/logs` - Stream agent logs
    - Query: `?taskId=xxx&level=error&limit=100`

### WebSocket Events

Real-time updates via `/ws`:

- `task:updated` - Task status change (pending → executing → completed/failed)
- `task:log` - New log entry for active task
- `agent:state` - Agent state snapshot (current task, queue size, uptime)
- `agent:error` - Critical agent error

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

### Frontend Architecture

**Components:**

- Task submission form
- Task status dashboard (real-time updates via WebSocket)
- Live log viewer (streaming logs for active task)
- Agent health indicator

**State Management:**

- Fetch initial tasks/status on page load (REST API)
- Subscribe to WebSocket for real-time updates
- Optimistic UI updates (submit task → immediate pending state)

### Agent ↔ API Communication

**Event Emission:**

- Agent emits events to API layer on state changes (task started, completed, failed, log written)
- API layer broadcasts to all connected WebSocket clients

**Implementation Pattern:**

```typescript
// In agent.ts
const eventBus = new EventEmitter();
eventBus.on('task:completed', (task) => {
    // API layer listens and broadcasts to WebSocket
});

// In api/websocket.ts
agent.eventBus.on('*', (event) => {
    broadcastToClients(event);
});
```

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
