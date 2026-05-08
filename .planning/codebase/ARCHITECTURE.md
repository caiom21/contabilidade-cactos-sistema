<!-- refreshed: 2026-05-06 -->
# Architecture

**Analysis Date:** 2026-05-06

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                      Next.js App Router                      │
│            (Pages, Layouts, Client Components)               │
├──────────────────┬──────────────────┬───────────────────────┤
│   Audit Dashboard│   Documents List │    User Management    │
│  `src/app/audit` │`src/app/documentos`│ `src/app/usuarios`  │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │                  │                     │
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│                    Business Logic Layer                      │
│         (Services, RBAC, Tax Engine, Sefaz Capture)          │
│   `src/lib/services`, `src/tax-engine`, `src/sefaz`          │
└─────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                 Data Access & Infrastructure                 │
│         (Prisma, Supabase, Storage, XML Parser)              │
│   `src/lib/db`, `src/lib/storage`, `src/xml-parser`          │
└─────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| SectorService | Management of sectors and access assignment. | `src/lib/services/SectorService.ts` |
| TaxEngine | High-precision tax calculations for PE state. | `src/tax-engine/pernambuco-tax-engine.ts` |
| AccessControl | Global RBAC enforcement (Manager, Collaborator, etc). | `src/lib/rbac/access-control.ts` |
| SefazCapture | Automated document synchronization from government APIs. | `src/sefaz/SefazCaptureService.ts` |
| PortfolioService | Portfolio multi-tenancy and client visibility. | `src/lib/services/PortfolioService.ts` |

## Pattern Overview

**Overall:** Layered Architecture with Service-Repository pattern (implemented via Prisma).

**Key Characteristics:**
- **Sector-based Multi-tenancy**: Access is partitioned by fiscal sectors.
- **Prisma-first Data Access**: No raw SQL where standard ORM features suffice.
- **Server Actions & API Routes**: Hybrid communication model.

## Layers

**UI Layer (Client):**
- Purpose: Presentation and user interaction.
- Location: `src/components/`, `src/app/`
- Contains: React components, hooks, stores (Zustand).

**Service Layer (Server):**
- Purpose: Core business rules and orchestrations.
- Location: `src/lib/services/`, `src/tax-engine/`
- Used by: Server Components and API Routes.

**Data Layer:**
- Purpose: Persistence and external data transformation.
- Location: `src/lib/db/`, `src/xml-parser/`

## Data Flow

### Primary Request Path (API)

1. Entry Point: API Route (`src/app/api/admin/sectors/route.ts`)
2. Processing: Auth Wrapper (`withAuth`) -> Service (`SectorService`) -> Database (`Prisma`)
3. Response: JSON output back to client.

### Fiscal Audit Flow

1. Sefaz Sync: (`src/sefaz/SefazCaptureService.ts`)
2. Parsing: (`src/xml-parser/`) -> Document Storage
3. Audit: (`src/audit-engine/`) -> Tax Rule validation -> Divergence Report

**State Management:**
- **Zustand**: Client-side auth and UI state (`src/store/`).
- **React Query**: API data fetching and caching.

## Key Abstractions

**withAuth:**
- Purpose: Higher-order wrapper for API routes to enforce RBAC.
- Location: `src/lib/auth/withAuth.ts`

**Sector Hierarchy:**
- Purpose: Organizational structure for partitioning client data.
- Pattern: User -> UserSector -> Sector -> ClientPortfolio -> Client.

## Architectural Constraints

- **Single-threaded Node Loop**: Heavy fiscal parsing offloaded to jobs (XmlParseJob).
- **TTL Constraint**: Storage access limited to 900s pre-signed URLs.
- **RBAC Strictness**: All client queries MUST include portfolio/sector filters.

## Anti-Patterns

### Logic in Components
**What happens:** Complex tax calculations or DB calls directly in `.tsx` files.
**Why it's wrong:** Hard to test and breaks separation of concerns.
**Do this instead:** Move logic to Services or TaxEngine.

## Error Handling

**Strategy:** Centralized Zod validation and Try-Catch blocks in Services.

---

*Architecture analysis: 2026-05-06*
