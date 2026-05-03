# Integrations

## SEFAZ (Secretaria da Fazenda)
- **Service**: `SefazCaptureService`
- **Mechanism**: SOAP Web Services with mTLS (A1 Certificates).
- **Automation**: `sefaz-capture.job.ts` for background document ingestion.
- **Tracking**: `NsuTrackerService` for incremental synchronization.
- **Parsing**: `FiscalParserFactory` supporting NF-e v4 and NFS-e.

## Supabase
- **Database**: PostgreSQL with RLS (Row Level Security).
- **Storage**: Used for fiscal documents, accessed via presigned URLs.
- **Authentication**: integrated with NextAuth.

## Audit Engine
- **Engine**: Proprietary `PernambucoTaxEngine` (v11.0).
- **External**: Playwright-based scraper (deprecated v8.0/v9.0 features preserved in `audit-engine/` for legacy support).
- **Logs**: Centralized audit logging via `createAuditLog`.

## Onboarding Flow
- **Certificate Validation**: `onboarding/certificate-validator.service.ts`.
- **Initialization**: Automated historical data load (90 days) upon client registration.
