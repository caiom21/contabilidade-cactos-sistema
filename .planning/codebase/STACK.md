# Technology Stack

**Analysis Date:** 2026-05-06

## Languages

**Primary:**
- TypeScript 5.x - Full codebase, strict type safety for fiscal calculations and RBAC.

**Secondary:**
- SQL (PostgreSQL) - Prisma migrations and raw queries for complex audit joins.
- HTML/CSS - UI components via React/Tailwind.

## Runtime

**Environment:**
- Node.js 20.x
- Next.js 16.2.4 (Turbopack enabled)

**Package Manager:**
- npm
- Lockfile: present (`package-lock.json`)

## Frameworks

**Core:**
- Next.js 16.2 (App Router) - Full-stack framework.
- React 19.x - Frontend UI.
- Prisma 5.22.0 - Database ORM and schema management.

**Testing:**
- Jest 30.x - Unit and integration testing.
- Playwright 1.44.0 - E2E testing.
- Cypress 15.x - Alternative E2E suite.

**Build/Dev:**
- Tailwind CSS 4.x - Styling engine.
- Storybook 8.6.x - Component development and documentation.

## Key Dependencies

**Critical:**
- `next-auth` 5.0.0-beta.31 - Authentication and Session management.
- `zod` 4.x - Schema validation for APIs and forms.
- `argon2` 0.44.0 - Secure password hashing (migrated from bcryptjs).
- `decimal.js` 10.6.0 - High-precision fiscal math.

**Infrastructure:**
- `@supabase/supabase-js` 2.x - Database and Auth infrastructure.
- `lucide-react` - UI Icons.

## Configuration

**Environment:**
- Configured via `.env` and `.env.local`.
- Strict multi-tenant filtering using `portfolio_id` and `sector_id`.

**Build:**
- `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `tailwind.config.js`.

## Platform Requirements

**Development:**
- Docker for local Supabase/PostgreSQL (recommended).
- Node.js 20.x environment.

**Production:**
- Vercel (Frontend/API).
- Supabase (Postgres, Storage, Auth).

---

*Stack analysis: 2026-05-06*
