# Codebase Structure

## Directory Overview
- `src/app/`: Next.js App Router.
    - `api/`: Route handlers for backend logic.
    - `(auth)/`: Protected routes (Dashboard, Clients, Users, etc.).
- `src/domain/`: Core business logic and domain interfaces (Hexagonal Architecture).
- `src/application/`: Application services, use cases, and orchestrators.
- `src/infrastructure/`: Adapters for external services (Prisma, SEFAZ, APIs).
- `src/components/`: React components organized by feature (e.g., `clients/`, `demands/`).
    - demand_assignees (Pivot table for acceptance lifecycle)
    - `ui/`: Shared base components (Shadcn).
    - `shared/`: High-level reusable components.
- `src/lib/`: Internal libraries and specialized utilities.
    - `auth/`: Authentication logic and RBAC.
    - `db/`: Database access helpers and Prisma instances.
    - `queue/`: Job queue configuration (pg-boss).
- `src/sefaz/`, `src/nfse/`: Specialized fiscal integration modules.
- `src/tax-engine/`: Tax calculation and auditing logic.
- `src/store/`: Frontend state management using Zustand.
- `src/types/`: Global TypeScript definitions.
- `prisma/`: Database schema and migration scripts.
- `scripts/`: Maintenance and data migration utilities.

## Naming Conventions
- **Files**: `kebab-case.ts` or `PascalCase.tsx` for components.
- **Directories**: `kebab-case`.
- **APIs**: Standard RESTful resource naming.
