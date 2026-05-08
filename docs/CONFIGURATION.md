# Configuration Guide

## Environment Variables

The project relies heavily on environment variables for database connections, authentication, and external service integrations.

### Core Variables
- `DATABASE_URL`: Connection string for PostgreSQL (Supabase connection pooler recommended).
- `DIRECT_URL`: Direct connection string used by Prisma for migrations (`prisma db push`).

### Authentication (NextAuth v5)
- `AUTH_SECRET`: A 32-byte secret used to encrypt NextAuth session cookies. MUST be set in production.
- `NEXTAUTH_URL`: The canonical URL of the application.

### Supabase Services
- `NEXT_PUBLIC_SUPABASE_URL`: The project URL (e.g., `https://[PROJECT_ID].supabase.co`).
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: The public anon key for frontend usage.
- `SUPABASE_SERVICE_ROLE_KEY`: Used strictly in backend server environments (Node.js) for bypassing RLS during Storage bucket operations and syncing data.

### External APIs
- `RECEITAWS_TOKEN`: Token for querying CNPJ information during the onboarding wizard.

> [!WARNING]  
> [VERIFY] Some infrastructure claims regarding SEFAZ mTLS configurations or Vercel deployment variables might not be fully discoverable from the repository structure alone.

## Supabase Storage Buckets
The application requires the following buckets to be configured in Supabase:
- `fiscal-documents`: Stores original NFe and NFSe XMLs. Access must be managed via Presigned URLs (TTL 15 min).
- `demand-attachments`: Stores user-uploaded files related to demands.

RLS must be enabled on these buckets to prevent unauthorized access.
