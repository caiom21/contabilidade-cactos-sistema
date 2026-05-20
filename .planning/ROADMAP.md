# Project Roadmap — Cactos Contabilidade

## Current Version: v11.4 (Staging)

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

### Phase 2.2: System Refactoring (Completed)
- [x] Decouple `runCactosAudit` from legacy PlaywrightScraperService.
- [x] Migrate `SefazCaptureService` to the new `CaptureEngine` architecture.
- [x] Implement robust error handling and logging for the capture pipeline.

### Phase 2.3: Decommissioning Legacy Features (Completed)
- [x] Purge `ContestationDraft` model and `needsContestation` DB column.
- [x] Remove all Contestation UI triggers, modals, and API routes.
- [x] Decommission legacy PDF generation and signing architecture.

### Phase 2.4: User & Portfolio Refactoring (Completed)
- [x] Refactor User and Client/Portfolio models to support Sector-based mechanics from `Site_Cactos`.
- [x] Implement `UserRole` (ADMIN, MANAGER, COLLABORATOR, REQUESTER) and `UserStatus`.
- [x] Create `Sector` model and link Users/Portfolios via `sectorIds`.
- [x] Migrate existing data to the new Sector-based permission structure.
- [x] Implement consolidated Sector & Demand management UI.

### Phase 2.5: Demand & Member Operationalization (Completed)
- [x] Implement Admin UI for User-Sector assignment.
- [x] Implement UI for Portfolio Member management within sectors.
- [x] Create User-facing Demand Dashboard (non-admin view).
- [x] Implement Broadcast Demands (Sector-wide or Portfolio-wide).

### Phase 2.6: UI Polish & Optimization (Completed)
- [x] Adjust spacing in Demand & Sector forms to prevent text breakage.
- [x] Implement global theme synchronization (Light/Dark mode) for custom components.
- [x] Optimize sector and demand components to prevent unnecessary re-renders.
- [x] Refactor UUID display in dropdowns to human-readable names.

### Phase 2.7: Demand Documentation & Status Lifecycle (Completed)
- [x] Implement Demand Status system (OPEN, IN_PROGRESS, REVIEW, COMPLETED).
- [x] Add ability for Admins to link/send fiscal documents to a specific Demand.
- [x] Implement Demand Completion flow for delegated users (status transition).
- [x] Create UI indicator for Demands with attached documentation.
- [x] Add "Mark as Completed" action with optional notes/evidence.

### Phase 2.8: Premium UI Polish & Performance Optimization (Completed)
- [x] Standardize spacing and typography across all Demand-related components.
- [x] Implement advanced glassmorphism and premium micro-interactions.
- [x] Optimize React rendering cycles to prevent unnecessary re-renders in Demand dashboards.
- [x] Enhance icon visibility and aesthetic consistency using a refined color palette.
- [x] Implement high-density layouts for better information visualization.

### Phase 2.9: UI Standardization & Client Onboarding Reform (Completed)
- [x] Refactor `OnboardingWizard` with Premium Glassmorphism and mono-typography.
- [x] Standardize `ClientList` with high-density table patterns from `DemandList`.
- [x] Implement memoized `ClientRow` for performance optimization.
- [x] Sync search and filter UI across Client and Demand pages.

### Phase 2.10: UI Standardization & Document Management Reform (Completed)
- [x] Refactor `DocumentList` with Premium Table patterns and `DocumentRow`.
- [x] Standardize `DocumentsHeader` with glassmorphic filter card and premium sync UI.
- [x] Refine Floating Selection Toolbar with high-density typography.
- [x] Sync tax intelligence indicators (Divergence/Opportunity) across the platform.

### Phase 2.11: Fiscal Capture & Calculation Stability (Completed)
- [x] Fix `TypeError: portfolios?.map` crash in `DocumentsHeader`.
- [x] Expand `NFeV4Strategy` to extract Insurance, Other Expenses, and Discounts.
- [x] Update `PernambucoTaxEngine` to include all fiscal components in ICMS-ST base.
- [x] Sync `extraMetadata` mapping for enhanced audit precision.

### Phase 2.12: Fiscal Capture Remediation (Completed)
- [x] Fix `vFrete` extraction in `NFeV4Strategy`.
- [x] Standardize `extraMetadata` mapping in `parseNFeXML.ts`.
- [x] Sync naming conventions in `TaxEngine` adapter.
- [x] Validate calculations with Freight, Insurance and Discounts.

### Phase 2.13: Advanced Tax Engine — PE Rules (Completed)
- [x] Implement "Base Dupla" (Gross-up) calculation for Antecipação Parcial.
- [x] Implement consolidated DIFAL formula for Simples Nacional.
- [x] Integrate Dynamic MVA per NCM in the tax engine pipeline.
- [x] Validate calculations against the reference table (Divergence Audit).

### Phase 3: NFS-e Integration & National Environment Support (Completed)
- [x] Refactor Schema (Prisma) for NFSe support (enum, iss_aliquota, dps_id).
- [x] Implement `NfseCaptureService` (mTLS with `adn.nfse.gov.br`) with MDCS Diagnostics.
- [x] Expand Tax Engine for ISS & Federal Retentions (BigInt).
- [x] Implement API Route and UI for NFS-e Capture.

### Phase 3.1: Fiscal Identification Logic (tpNF, CFOP, Modelo) (Completed)
- [x] Extract `mod` (Modelo) from NFe XML.
- [x] Map `modelo` in `TaxEngineInput`.
- [x] Implement Direction Identification (Inbound vs Outbound) based on `tpNF` and `CFOP`.
- [x] Update `PernambucoTaxEngine` to respect document direction.

### Phase 3.2: NFSe ADN REST Refactoring & Resiliency (Completed)
- [x] Refactor `NfseCaptureService` to use REST instead of SOAP.
- [x] Implement `IssTaxEngine` for federal retentions (PIS/COFINS/CSLL/IR/INSS).
- [x] Optimize mTLS dispatcher lifecycle and caching.
- [x] Implement Gzip decompression for ADN JSON payloads.

### Phase 3.3: Authentication & DB Stabilization (Completed)
- [x] Refactor Password Engine to BcryptJS for Netlify compatibility.
- [x] Remove Advisory Locks for PgBouncer compatibility.
- [x] Implement resilient error handling in Auth callbacks.
- [x] Verify legacy hash migration path.

### Phase 3.4: NF-e Distribution Refactoring (Hexagonal Architecture) (Completed)
- [x] Refactor `SefazCaptureService` to use Hexagonal Architecture.
- [x] Implement `fetchNfeDistribution` as a clean infra-provider.
- [x] Implement domain-driven XML processing (zlib, Base64).
- [x] Implement Zod-based response validation and tipagem forte.
- [x] Align with distDFeInt_v1.01.xsd and MOC 7.0.

### Phase 3.5: Fiscal Dispatcher & Rate-Limit Governance (Completed)
- [x] Implement `FiscalDispatchWorker` for background processing.
- [x] Add `sefazBlockedUntil` governance for rate-limit protection.
- [x] Implement throttle (3s delay) for automated XML downloads.
- [x] Add real-time SEFAZ status in UI and API.

### Phase 3.6: Granular RBAC & Multitier User Hierarchy (Upcoming)
- [ ] Refactor `UserRole` enum (Master, Gerente, Atendente, Coordenador, Comum).
- [ ] Implement hierarchical monitoring logic (Managers/Coordinators see subordinates).
- [ ] Implement sector-based visibility for Coordinators.
- [ ] Update UI gates and RBAC middleware for the five new roles.

### Phase 3.7: Demand Acceptance Mechanic (Completed)
- [x] Refactor Prisma schema for `DemandAssignee` (explicit M:N).
- [x] Implement data migration for existing responsibles.
- [x] Implement `acceptDemand` service logic and API endpoint.
- [x] Create `AcceptDemandModal` and integrate with `DemandDetailsModal`.
- [x] Implement selective action blocking based on acceptance status.

### Phase 4: Advanced Intelligence & OCR (Upcoming)
- [ ] Implement Gemini 1.5 Flash for PDF DANFE OCR parsing.
- [ ] Automated historical data migration for legacy records.

### Phase 4.1: Conference Report Generator (Completed)
- [x] Prisma Schema: Add `ReportStatus` enum, `DecretoNcm`, `RegulamentoIcmsPE`, and `RelatorioConferencia` models.
- [x] Multi-tenant BOLA Isolation using `checkDocumentPermission` in API and workers.
- [x] Implement hybrid PDF generation (synchronous streaming vs. async pg-boss worker).
- [x] Create `PernambucoFiscalResolver` using absolute BigInt and Basis Points.
- [x] UI buttons, toaster status hook, and realtime update tracking.

### Phase 4.2: Automated SEFAZ Daily Collector (Completed)
- [x] Database Schema: Added `SyncDocumentType`, `SyncStatus` enums and `SyncLog` model for tracking.
- [x] Domain Orchestrator: Built `CollectorSyncService` managing secure certificate decryption, last NSU retrieval, and database upserts.
- [x] SOAP Infrastructure Gateway: Built `SefazSoapGateway` with standard mTLS agents and staging sandbox fallback logic.
- [x] Background Worker: Implemented `SefazCollectorWorker` in pg-boss to consume and run isolated tenant capture tasks.
- [x] Trigger Architecture: Created API Routes for cron execution and serverless queue draining (`/api/cron/collector-trigger` and `/api/workers/sefaz-sync`).
- [x] E2E Unit Tests: Designed and ran robust Jest unit tests validating decryption, gateway captures, and fail-safe logs.

## System Health
- **Architecture**: Next.js 16 (App Router), Prisma, Supabase.
- **Precision**: 100% BigInt-based monetary logic.
- **Security**: Multitenancy enforced via RLS and portfolio isolation.
