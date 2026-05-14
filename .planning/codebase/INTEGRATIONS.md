# External Integrations

## Primary Services
- **Supabase**:
    - **PostgreSQL**: Central database.
    - **Storage**: Storage for XML and PDF documents (Presigned URLs with 15m TTL).
    - **Realtime**: Notifications for demand updates.
- **NextAuth.js**: Authentication provider with custom Prisma adapter and MFA support.

## Fiscal Authorities
- **SEFAZ (NFe Distribution)**: SOAP and REST (via mTLS) for NFe capturing and manifestation.
- **ADN (NFSe National Environment)**: REST integration for service-based invoice capturing.
- **Systax**: Integration for fiscal classification and NCM-based tax rules.

## Infrastructure & DevOps
- **Netlify**: Frontend and API hosting (Serverless).
- **PostgreSQL (pg-boss)**: Task queuing and management.
- **External Monitoring**: Sentry/Audit logging for security tracking.
