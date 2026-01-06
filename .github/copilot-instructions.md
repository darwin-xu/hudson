# Hudson - Coding Guidelines

## Code Style & Formatting

- **Indentation**: 4 spaces (no tabs)
- **Formatter**: All code must be formatted with Prettier
- Run `prettier --write .` before committing

## Testing Requirements

- All new features must include regression tests
- Maintain minimum code coverage of 80%
- Run tests before opening PRs: `npm test` or `pytest` (as applicable)
- Use descriptive test names that document expected behavior

## General Principles

- Write clear, readable code over clever code
- Document public APIs and non-obvious logic
- For detailed architecture and design decisions, see [DESIGN.md](./DESIGN.md)
