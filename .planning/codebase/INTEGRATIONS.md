# External Integrations

**Analysis Date:** 2026-05-06

## APIs & External Services

**Fiscal & SEFAZ:**
- SEFAZ (Secretaria da Fazenda) - NFe and NFSe document capture.
  - SDK/Client: Custom implementation in `src/sefaz/`.
  - Auth: Digital Certificate (A1) managed in `src/certificates/`.

**AI & OCR:**
- Google Gemini (Flash 1.5) - PDF parsing and OCR for DANFE files.
  - SDK/Client: `@google/generative-ai`.
  - Auth: `GOOGLE_AI_API_KEY`.

**Tax Intelligence:**
- Systax - External tax rules and Regime ID resolution.
  - Implementation: `src/systax/`.

## Data Storage

**Databases:**
- PostgreSQL (Supabase)
  - Connection: `DATABASE_URL` (Direct) / `DIRECT_URL` (Migrations).
  - Client: Prisma Client.

**File Storage:**
- Supabase Storage - Archiving fiscal PDFs and XMLs.
  - Implementation: `src/lib/storage.ts`.
  - Security: Presigned URLs (15 min TTL).

**Caching:**
- None (currently relies on Prisma/Next.js request caching).

## Authentication & Identity

**Auth Provider:**
- NextAuth.js (v5 Beta)
  - Implementation: `src/lib/auth/`.
  - Strategy: JWT with Argon2id password verification.
  - RBAC: Custom Sector-based architecture in `src/lib/rbac/`.

## Monitoring & Observability

**Error Tracking:**
- None detected (potential improvement).

**Logs:**
- Custom `AuditLog` model in Prisma for user actions and system events.

## CI/CD & Deployment

**Hosting:**
- Vercel (Next.js).

**CI Pipeline:**
- GitHub Actions (implied by `.github/` presence).

## Environment Configuration

**Required env vars:**
- `DATABASE_URL`, `NEXTAUTH_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GOOGLE_AI_API_KEY`.

**Secrets location:**
- Vercel Environment Variables / GitHub Secrets.

## Webhooks & Callbacks

**Incoming:**
- `/api/webhooks/supabase` (for Auth synchronization).

**Outgoing:**
- None.

---

*Integration audit: 2026-05-06*
