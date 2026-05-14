# Testing Strategy

## Layers
- **Unit Tests**: Logic verification using Jest. Focused on `tax-engine` and `lib/utils`.
- **Integration Tests**: Verification of service interactions (e.g., Prisma + Services).
- **E2E Tests**: Playwright and Cypress for critical flows (Login, Demand Creation, Document Download).

## Tools
- **Jest**: Primary test runner.
- **Playwright**: Browser-based testing.
- **Storybook**: Visual component testing and documentation.

## Guidelines
- **Coverage**: Aim for high coverage in critical modules (Fiscal, Auth).
- **Mocking**: Use `node-mocks-http` for API testing and manual mocks for external fiscal services (SEFAZ).
- **CI/CD**: Tests should run on PRs to ensure stability.
