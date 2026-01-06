# Hudson - Coding Guidelines

## Code Style & Formatting

- **Indentation**: 4 spaces (no tabs)
- **Formatter**: All code must be formatted with Prettier
- Run `prettier --write .` before committing

## Testing Requirements

- All new features must include regression tests
- Current test coverage: ~46% (see jest.config.js for thresholds)
- Run tests before opening PRs: `npm test`
- Use descriptive test names that document expected behavior

**Coverage Status**:

- Core utilities (retry, logger, config): >80% covered ✓
- LLM & MCP modules: >85% covered ✓
- Agent & StateManager: >50% covered
- API routes & WebSocket: Not yet covered - future work

## General Principles

- Write clear, readable code over clever code
- Document public APIs and non-obvious logic
- For detailed architecture and design decisions, see [DESIGN.md](../DESIGN.md)
