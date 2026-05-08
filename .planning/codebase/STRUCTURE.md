# Codebase Structure

**Analysis Date:** 2026-05-06

## Directory Layout

```
contabilidade-cactos-sistema/
├── prisma/             # Schema and Seed definitions
├── public/             # Static assets
├── src/
│   ├── app/            # Next.js Routes and Pages
│   ├── audit/          # Audit logic and engines
│   ├── components/     # UI Component library (Atomic Design-ish)
│   ├── lib/            # Shared utilities and services
│   │   ├── auth/       # Authentication configuration
│   │   ├── rbac/       # Access control logic
│   │   ├── services/   # Business logic services
│   │   └── utils/      # General helper functions
│   ├── tax-engine/     # Fiscal calculation modules
│   ├── sefaz/          # Government API integration
│   ├── store/          # Global state (Zustand)
│   └── types/          # TypeScript definitions
└── .planning/          # GSD framework intelligence
```

## Directory Purposes

**src/app:**
- Purpose: Defines the application's routing structure using App Router.
- Contains: `page.tsx` (views), `layout.tsx` (frames), `api/` (endpoints).

**src/lib/services:**
- Purpose: Domain-specific logic independent of UI.
- Key files: `SectorService.ts`, `PortfolioService.ts`, `ClientService.ts`.

**src/tax-engine:**
- Purpose: Pure functions and classes for tax rules (ICMS, IPI, etc).
- Key files: `pernambuco-tax-engine.ts`.

## Key File Locations

**Entry Points:**
- `src/app/page.tsx`: Landing/Main Dashboard.
- `src/app/login/page.tsx`: Auth Entry.

**Configuration:**
- `src/lib/auth/config.ts`: NextAuth parameters.
- `src/lib/db/prisma.ts`: DB Client instance.

**Core Logic:**
- `src/types/rbac.ts`: Source of truth for permissions.
- `prisma/schema.prisma`: Database source of truth.

## Naming Conventions

**Files:**
- Components: PascalCase (`AuditDashboard.tsx`).
- Services/Utilities: PascalCase or camelCase (`SectorService.ts`, `money.ts`).
- Hooks: camelCase starting with "use" (`useAuthStore.ts`).

**Directories:**
- Feature-based: kebab-case (`tax-engine`, `xml-parser`).

## Where to Add New Code

**New Feature (Admin):**
- UI: `src/app/(auth)/admin/[feature]/page.tsx`
- Service: `src/lib/services/[Feature]Service.ts`

**New UI Component:**
- Implementation: `src/components/ui/` (shared) or `src/components/[feature]/` (specific).

**New Utility:**
- Shared helpers: `src/lib/utils/`

---

*Structure analysis: 2026-05-06*
