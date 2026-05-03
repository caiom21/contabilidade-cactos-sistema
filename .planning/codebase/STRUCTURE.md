# Structure

## Directory Map

### Root
- `/src`: Source code.
- `/prisma`: Schema and migrations.
- `/cypress`: E2E tests.
- `/tests`: Unit and integration tests.
- `/Obsidian Vault`: Project documentation.

### src/
- `app/`: Next.js App Router (pages and API routes).
- `components/`: React components grouped by domain.
- `lib/`: Shared utilities, db clients, and domain-agnostic logic.
- `sefaz/`: SEFAZ integration services and jobs.
- `tax-engine/`: Core tax calculation logic.
- `audit/`: High-level audit orchestration.
- `audit-engine/`: Lower-level audit primitives and legacy scrapers.
- `onboarding/`: Client setup and certificate validation.
- `certificates/`: AES-256-GCM certificate management.
- `xml-parser/`: XML to JSON conversion and bridge.
- `store/`: Zustand state definitions.
- `hooks/`: Custom React hooks.
- `types/`: Shared TypeScript definitions.

### prisma/
- `schema.prisma`: Core data model.
- `migrations/`: SQL migration history.
- `seed_v11.ts`: Data seeding for v11 environment.

## Key Files
- `src/tax-engine/pernambuco-tax-engine.ts`: Core fiscal logic.
- `src/sefaz/SefazCaptureService.ts`: Main SEFAZ communication hub.
- `src/lib/db/index.ts`: Database client initialization.
- `src/lib/auth/index.ts`: Authentication configuration.
