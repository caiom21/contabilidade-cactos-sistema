# Testing

## Frameworks
- **Unit/Integration**: Jest with `@jest/globals`.
- **E2E**: Cypress (flow validation) and Playwright (scrapers).

## Structure
- Unit tests located in `tests/unit` or `**/__tests__`.
- E2E tests in `cypress/e2e`.

## Key Test Suites
- **Tax Engine**: `tests/unit/tax-engine.test.ts` (Validates mathematical precision).
- **SEFAZ Capture**: `src/sefaz/__tests__/SefazCaptureService.test.ts`.
- **Auth**: `tests/unit/auth.test.ts`.
- **Certificates**: `tests/unit/certificate.service.test.ts`.

## Environment
- Isolated `tsconfig.json` for tests to prevent namespace collisions (Jest vs Cypress).
- Database mocking or dedicated test database for integration tests.

## Running Tests
- `npm run test`: Jest watch mode.
- `npm run test:ci`: Jest CI mode with coverage.
- `npm run test:e2e`: Playwright/Cypress execution.
