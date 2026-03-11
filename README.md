# Hudson

Autonomous AI agent using LLM and MCP for continuous task execution.

## Overview

Hudson is an AI-powered agent that leverages Large Language Models (LLMs) and the Model Context Protocol (MCP) to execute tasks continuously and autonomously. It operates in the background, making intelligent decisions about tool usage and task execution.

## Features

- **Web Dashboard**: Full-featured web UI for task management, status monitoring, and log viewing
- **LLM-Driven Decision Making**: Uses OpenAI (extensible to other providers) to decide which tools to execute
- **MCP Integration**: Connects to MCP servers for tool capabilities
- **Task Queue Management**: Persistent task queue with priority support
- **REST API**: Submit tasks and monitor agent status via HTTP
- **WebSocket Real-Time Updates**: Live task status and agent state updates
- **Resilient Execution**: Automatic retries with exponential backoff for transient failures
- **Structured Logging**: Full observability with correlation IDs

## Web UI

Hudson includes a built-in web dashboard accessible at `http://localhost:3000` that provides:

- **Agent Status Panel**: Real-time view of uptime, completed/failed tasks, and MCP connection status
- **Task Creation**: Submit new tasks with description and priority
- **Task List**: View all tasks with status filtering and real-time updates
- **Task Details**: Click any task to see full details including result/error
- **Live Logs**: View and filter application logs
- **Real-time Updates**: All changes pushed via WebSocket instantly

![Dashboard Screenshot](docs/dashboard-preview.png)

## Quick Start

### Prerequisites

- Node.js >= 18
- OpenAI API key

### Installation

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env and add your OpenAI API key
# OPENAI_API_KEY=your_key_here
```

### Running

```bash
# Development mode (with hot reload)
npm run dev

# Build for production
npm run build

# Run production build
npm start
```

### Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## Usage

### Submit a Task

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"description": "Read the contents of README.md", "priority": 1}'
```

### Check Task Status

```bash
curl http://localhost:3000/api/tasks/<task-id>
```

### List All Tasks

```bash
curl http://localhost:3000/api/tasks
```

### Agent Status

```bash
curl http://localhost:3000/api/status
```

### WebSocket Connection

Connect to `ws://localhost:3000/ws` to receive real-time updates:

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

ws.onmessage = (event) => {
    const { type, payload } = JSON.parse(event.data);
    console.log(type, payload);
};
```

## Configuration

Edit `config.yaml` to customize:

- Agent behavior (retry limits, polling intervals)
- LLM settings (model, temperature, max tokens)
- MCP server connections
- API server configuration
- Logging preferences

## Architecture

See [docs/DESIGN.md](docs/DESIGN.md) for detailed architecture documentation.

## Development

- **Code Style**: 4 spaces, formatted with Prettier
- **Testing**: All features require regression tests (80% coverage minimum)
- **Linting**: Run `npm run format` before committing

## License

MIT
