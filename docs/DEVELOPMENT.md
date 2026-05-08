# Development Guidelines

## Coding Standards

### TypeScript
- **Strict Typing**: No `any` allowed in new code. Use `unknown` if a type is truly dynamic.
- **Interfaces vs Types**: Prefer `type` for unions and primitives, `interface` for object shapes.
- **BigInt Math**: All financial math MUST use `BigInt` (basis points / centavos) to prevent floating-point precision errors. Never use standard `number` for currency.

### Next.js (App Router)
- **Server Components**: Default to Server Components. Use `'use client'` only when React state (`useState`, `useEffect`) or browser APIs are required.
- **Route Handlers**: API routes (`app/api/**/route.ts`) must be async and use the `NextResponse` standard.
- **RBAC Wrapper**: Always wrap API handlers with `withAuth("ACTION", "RESOURCE", handler)` from `@/lib/auth/withAuth`.

### Prisma Database
- Always run `npx prisma format` after making schema changes.
- Naming conventions in Prisma: Models are `PascalCase`, fields are `camelCase`, and DB tables map to `snake_case` using `@@map("table_name")` and `@map("column_name")`.

## Git Workflow
- We use the `gsd` tooling for planning and task extraction.
- Commits should be atomic and follow conventional commits (e.g., `feat(tax): add ...`, `fix(ui): resolve ...`).
- PRs should be tied to a specific Phase ID if applicable.

## Linting
- The project enforces `npx tsc --noEmit` as a hard gate. The `src/` directory must be 100% free of TypeScript errors before any merge.
