# Concerns

## Technical Debt
- **Legacy Scraper**: `playwright-scraper.ts` is still present but its functionality is being replaced by the proprietary tax engine.
- **Systax Cleanup**: Some Systax-related code was archived but traces might remain in database migrations or old schema versions.
- **Migration Sync**: Prisma migrations are currently out of sync with the physical schema (resolved via `db push`). This needs a formal baseline.

## Potential Risks
- **Memory Pressure**: While certificates are wiped, high-concurrency SEFAZ capture jobs could consume significant memory if many large XMLs are processed in parallel.
- **SEFAZ Availability**: Dependence on state SEFAZ endpoints which can be unstable or have rate limits.
- **Certificate Expiry**: System relies on users proactively updating A1 certificates before expiry.

## Areas for Improvement
- **Logging**: Enhance observability of the background capture jobs.
- **Auto-Audit Stabilization**: Monitor the newly implemented automated audit trigger on document upload.
- **Caching**: Implement a caching layer for tax rules to reduce DB load during batch audits.
