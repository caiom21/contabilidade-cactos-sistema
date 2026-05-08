# Testing Patterns

**Analysis Date:** 2026-05-06

## Test Framework

**Runner:**
- Jest 30.x
- Config: `jest.config.ts`

**Assertion Library:**
- Jest Expect.

**Run Commands:**
```bash
npm test              # Run unit tests
npm run test:ci       # Coverage and CI checks
npm run test:e2e      # Playwright integration tests
```

## Test File Organization

**Location:**
- Co-located in `__tests__` directories near the implementation.

**Naming:**
- `*.test.ts` or `*.spec.ts`.

## Test Structure

**Suite Organization:**
```typescript
describe('SectorService', () => {
  it('should create a sector when name is valid', async () => {
    // Arrange
    // Act
    // Assert
  });
});
```

## Mocking

**Framework:** Jest Mocks.

**What to Mock:**
- External APIs (Sefaz, Gemini).
- Prisma Client (for unit tests).

**What NOT to Mock:**
- Pure logic (TaxEngine).
- Helper utilities.

## Coverage

**Requirements:** High coverage expected for `tax-engine` and `rbac` logic.

## Test Types

**Unit Tests:**
- Focus on business logic in `src/lib/services/` and `src/tax-engine/`.

**Integration Tests:**
- API routes and Prisma interactions.

**E2E Tests:**
- Critical flows (Login, Document Upload, Audit Run) using Playwright.

---

*Testing analysis: 2026-05-06*
