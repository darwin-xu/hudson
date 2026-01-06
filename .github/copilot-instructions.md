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
- For detailed architecture and design decisions, see [DESIGN.md](../docs/DESIGN.md)

## Documentation Expectations

- All design work must be well documented and organized inside the docs/ folder so future contributors can find it.
- Bugs and failing test cases should be fixed immediately; no documentation-only notes should replace the fix, and recorded errors must be resolved rather than left open.

## Type Safety & Strict Mode

- Enable TypeScript strict mode (already configured)
- Avoid `any` types; use explicit type annotations or generics
- Prefer interfaces over type aliases for exported contracts
- Use exhaustive checks in switch statements and type guards

## Error Handling & Recovery

- All async operations must have explicit error handling (try-catch or `.catch()`)
- Classify errors as transient (retry) or permanent (fail fast)
- Provide context-rich error messages with relevant data (task ID, tool name, etc.)
- Use custom error classes (e.g., `RetryableError`) for error classification
- Never silently swallow errors; log them with appropriate severity level

## Logging & Observability

- Use structured logging (JSON format) with correlation IDs for trace tracking
- Include relevant context (task ID, user ID, operation name) in all log entries
- Log at appropriate levels: `error` (failures), `warn` (degradation), `info` (milestones), `debug` (detailed flow)
- Avoid logging sensitive data (API keys, tokens, personal information)

## Code Organization & Naming

- Use clear, descriptive names for functions, classes, and variables (avoid abbreviations)
- Follow single responsibility principle; each module should have one reason to change
- Keep functions small and focused (aim for <50 lines)
- Remove dead code immediately; do not leave commented-out code
- Use constants for magic numbers and strings

## Configuration & Secrets

- All secrets (API keys, database credentials) must come from environment variables
- Never hardcode secrets or defaults in code
- Use `.env.example` to document required configuration
- Validate configuration at startup; fail fast if required values are missing

## Performance & Resource Management

- Close database connections and file handles in cleanup handlers (`afterEach`, `.close()`)
- Set reasonable timeouts for external API calls (LLM, MCP)
- Avoid blocking operations in async code; use Promise-based APIs
- Profile memory usage for long-running agent loops
- Use connection pooling for database operations (when applicable)

## Input Validation

- Validate all inputs at API boundaries (request bodies, query parameters)
- Sanitize data before passing to external systems
- Check preconditions at function entry; fail fast with meaningful errors
- Use TypeScript for compile-time validation where possible

## Backwards Compatibility

- Document breaking changes clearly in commit messages and PRs
- Consider migration paths for schema or API changes
- Use feature flags for gradual rollouts of major changes
- Maintain deprecated APIs for at least one minor version before removal
