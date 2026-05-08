# API Reference

The backend exposes several REST API routes located in `src/app/api/`. These routes are built using Next.js 15 App Router standard (`NextResponse`).

## Authentication Wrapper
Almost all APIs are protected by the `withAuth` wrapper, which ensures:
1. The user has an active session (NextAuth v5).
2. The user's role has the necessary permission to perform the `Action` on the `Resource` (RBAC).

## Core Endpoints

### Demands (`/api/demands`)
- `GET /api/demands`: Lists demands. Filtered by Sector (Multitenant). Requires `READ DEMAND` permission.
- `POST /api/demands`: Creates a new demand. Supports sector or portfolio broadcast logic. Requires `CREATE DEMAND` permission.
- `PATCH /api/demands/[id]`: Updates a demand's status. Handles history logging and completion notes. Requires `UPDATE DEMAND`.

### Documents (`/api/documents`)
- `GET /api/documents`: Lists uploaded fiscal documents with infinite scrolling/pagination.
- `GET /api/documents/[id]`: Retrieves metadata and parsed JSON payload for a single document.
- `POST /api/documents/[id]/audit`: Triggers the `CactosTaxEngine` to audit the document against state rules.
- `GET /api/documents/[id]/signed-url`: Securely fetches a short-lived presigned URL from Supabase Storage for downloading the raw XML/PDF.

### Sectors (`/api/admin/sectors`)
- `GET /api/admin/sectors`: Lists all sectors. Requires `READ SECTOR` (usually ADMIN or MANAGER).
- `POST /api/admin/sectors`: Creates a new sector.
- `POST /api/admin/sectors/[id]/members`: Assigns users to a specific sector.

## Response Standards
- **200 OK**: Request succeeded. Returns JSON payload.
- **400 Bad Request**: Missing or invalid parameters.
- **401 Unauthorized**: No active session found.
- **403 Forbidden**: User session found, but role lacks RBAC permission.
- **404 Not Found**: Entity not found in Prisma.
- **500 Internal Server Error**: Unexpected failure (check server logs).
