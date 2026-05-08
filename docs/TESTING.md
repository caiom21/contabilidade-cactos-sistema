# Testing Strategy

## Frameworks
Cactos Contabilidade utilizes a dual-layer testing strategy to ensure both unit-level precision and end-to-end reliability.

- **Jest**: Used for unit tests, specifically for the `CactosTaxEngine` where mathematical precision is critical.
- **Cypress**: Used for E2E flows (Onboarding, Document extraction, Demand lifecycle).

## Running Tests

### Unit Tests (Jest)
To run all unit tests:
```bash
npm run test
```
To run tests with coverage:
```bash
npm run test:coverage
```

### E2E Tests (Cypress)
To open the Cypress test runner (Interactive Mode):
```bash
npx cypress open
```
To run Cypress headlessly:
```bash
npx cypress run
```

## Testing the Tax Engine
The `CactosTaxEngine` operates heavily on `BigInt`. When writing tests for the engine:
- Always suffix numbers with `n` (e.g., `10000n` for R$ 100,00).
- Mock the Prisma database responses when testing specific tax rules (MVA, Alíquota Interna).
- Ensure testing for both `INBOUND` and `OUTBOUND` logic using the `isSaida()` utility.

## Testing RBAC
When testing APIs, ensure that you validate the `withAuth` wrapper behavior by mocking different session roles (`ADMIN`, `MANAGER`, `COLLABORATOR`, `REQUESTER`) and ensuring `403 Forbidden` is returned where appropriate.
