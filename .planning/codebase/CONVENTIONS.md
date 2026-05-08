# Coding Conventions

**Analysis Date:** 2026-05-06

## Naming Patterns

**Files:**
- React Components: PascalCase (`Sidebar.tsx`).
- Services: PascalCase (`SectorService.ts`).
- Utility modules: camelCase (`money.ts`).
- Types: camelCase or kebab-case (`rbac.ts`, `auth.d.ts`).

**Functions:**
- camelCase: `calculateTax`, `formatCurrency`.

**Variables:**
- camelCase: `userRole`, `clientPortfolio`.
- Constants: UPPER_SNAKE_CASE: `DEFAULT_TTL`.

**Types/Interfaces:**
- PascalCase: `UserRole`, `Action`, `Resource`.

## Code Style

**Formatting:**
- Prettier (configured in `package.json` and `.prettierrc` if present).

**Linting:**
- ESLint with Next.js core-web-vitals and TypeScript extensions.
- Config: `eslint.config.mjs`.

## Import Organization

**Order:**
1. React and Next.js core.
2. External packages (`lucide-react`, `zod`).
3. Internal path aliases (`@/lib/...`, `@/components/...`).
4. Relative imports (`./types`).

**Path Aliases:**
- `@/*` -> `src/*`

## Error Handling

**Patterns:**
- **Zod for Inputs**: All API request bodies and form inputs must be validated by a schema.
- **Try-Catch in Services**: Services catch low-level errors and throw descriptive domain errors.
- **withAuth Wrapper**: Centralized authorization error handling.

## Logging

**Framework:** Custom `AuditLog` model for user-facing audit trails.

**Patterns:**
- Important mutations (CREATE, UPDATE, DELETE) should log an `AuditLog` entry.

## Module Design

**Exports:**
- Named exports preferred over default exports for Services and Types to improve IDE discovery and refactoring safety.

---

*Convention analysis: 2026-05-06*
