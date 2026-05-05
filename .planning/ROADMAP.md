# Project Roadmap — Cactos Contabilidade

## Current Version: v11.2 (Staging)

### Phase 1: Core Automation & Audit Consolidation (Completed)
- [x] Fix zeroed ICMS calculations (BigInt/Centavos mapping).
- [x] Consolidate XML parsing bridge (`parseNFeXML`).
- [x] Automate fiscal audit on document upload.
- [x] Implementation of `runCactosAudit` in API routes.

### Phase 2: UI/UX Reform & Integrated Flows (Completed)
- [x] Selection-driven calculation flow in Documents list.
- [x] Global "Selection Mode" with dynamic theme shift.
- [x] Integrated batch calculation configuration and execution page.
- [x] Sidebar cleanup (Removal of standalone 'Cálculos' and 'Contestações').
- [x] XML content preview in `DocumentViewer`.

### Phase 2.1: Audit Divergence & Batch Export (Completed)
- [x] Implement divergence calculation (Recalculated vs Document Value).
- [x] Add visual divergence indicators in the Documents list.
- [x] Implement Selection-based Batch Download (ZIP).
- [x] Update Audit summary with divergence insights.

### Phase 3: Advanced Intelligence & OCR (Upcoming)
- [ ] Implement Gemini 1.5 Flash for PDF DANFE OCR parsing.
- [ ] Automated historical data migration for legacy records.
- [ ] Batch technical contestation module with PKCS#7 signing.
- [ ] Portfolio-level fiscal health dashboard.

## System Health
- **Architecture**: Next.js 16 (App Router), Prisma, Supabase.
- **Precision**: 100% BigInt-based monetary logic.
- **Security**: Multitenancy enforced via RLS and portfolio isolation.
