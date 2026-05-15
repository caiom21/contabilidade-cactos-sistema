# Technical Concerns & Debt

## High Priority
- **Legacy SOAP Migration**: Portions of `SefazCaptureService` still use legacy SOAP builders that need refactoring to the new hexagonal structure.
- **Certificate Management**: mTLS certificates are handled via file system; rotation and secure storage in Supabase Vault should be considered.
- **Large Dataset Performance**: The `DocumentList` table may experience lag with >1000 records; virtualization is required.

## Technical Debt
- **Type Safety**: Some older modules still use `any` or loose types (e.g., legacy `UserRole` references).
- **MFA Flow**: The MFA requirement for all users may impact the onboarding experience; a self-service setup flow is partially implemented.
- **Database Indexing**: As the multi-tenant data grows, indexes on `tenantId` + `resourceId` need optimization.

## Future Considerations
- **Global MASTER role**: Currently, MASTER visibility is being globalized; a global "System Admin" level might be needed for SaaS management.
- **API Rate Limiting**: SEFAZ 656 errors (Usage Limit) are mitigated but not fully eliminated; more advanced governance is needed.
