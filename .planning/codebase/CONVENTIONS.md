# Conventions

## Code Style
- **Language**: English for code and comments.
- **Principles**: SOLID and Clean Code are strictly enforced.
- **Typing**: Strict TypeScript (`noImplicitAny`, etc.).
- **Consistency**: Use of `@/` aliases for imports.

## Database
- **Naming**: `snake_case` for columns and tables in the database (mapped via Prisma).
- **Precision**: Monetary values must use `BigInt` (cents). Basis points for rates.
- **Auditing**: Every mutation must be recorded in the audit log.

## UI/UX
- **Theme**: Neon Dark / Glassmorphism.
- **Components**: Shadcn UI patterns.
- **Responsiveness**: Mobile-first with Tailwind.

## Security
- **Isolation**: Tenant isolation enforced by `clientId` filters.
- **Files**: Zero-disk policy for sensitive buffers.
- **Tokens**: 15-minute TTL for presigned URLs and session tokens.
- **Validation**: Zod schema validation for all inputs.

## Git & Workflow
- **Branching**: `staging` as the main development branch.
- **Commits**: Conventional commits.
- **Verification**: `npm run type-check` and tests must pass before merge.
