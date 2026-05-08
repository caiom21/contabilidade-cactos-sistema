# Codebase Concerns

**Analysis Date:** 2026-05-06

## Tech Debt

**Large UI Components:**
- Issue: `src/app/(auth)/carteiras/[id]/page.tsx` (716 lines) contains mixed UI and data logic.
- Impact: Difficult to maintain and test specific parts of the portfolio view.
- Fix approach: Subdivide into smaller components (e.g., `PortfolioHeader`, `ClientList`, `AssignmentForm`).

**Legacy Code Remains:**
- Issue: Some files may still reference `bcryptjs` in comments or unused imports despite the migration to `argon2`.
- Impact: Confusion for future developers.
- Fix approach: Final cleanup pass to remove any stale `Role` enum or `bcrypt` references.

## Known Bugs

**Turbopack Cache Persistence:**
- Symptoms: `npm run dev` occasionally fails to pick up import changes even when files on disk are correct.
- Trigger: Significant refactoring of shared library paths.
- Workaround: `rm -rf .next` and restart server.

## Security Considerations

**Digital Certificate Storage:**
- Risk: Encrypted certificates and passwords stored in Postgres.
- Current mitigation: AES encryption.
- Recommendations: Consider HashiCorp Vault or AWS KMS for key management if scaling beyond V1.

## Performance Bottlenecks

**XML Batch Parsing:**
- Problem: Large batches of fiscal XMLs can block the main thread if not handled asynchronously.
- Files: `src/xml-parser/`
- Improvement path: Ensure `XmlParseJob` is fully processed via background queues/workers.

## Fragile Areas

**Tax Engine Regex/Parsing:**
- Why fragile: Fiscal XMLs from different versions of SEFAZ have subtle differences.
- Safe modification: Always run `pernambuco-tax-engine.test.ts` after any logic change.

---

*Concerns audit: 2026-05-06*
