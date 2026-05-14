# Codebase Architecture

## Design Patterns & Principles
- **Hexagonal Architecture (Ports & Adapters)**: Decoupling core fiscal logic from infrastructure (SEFAZ SOAP vs REST).
- **Multi-tenancy (Isolated)**: Row-level isolation via `tenantId`. Every core model is tied to a Tenant.
- **Hierarchical RBAC**: 6-tier permission system (`MASTER` to `ATENDE`) with direct and sector-based reporting.
- **Event-Driven Processing**: Use of `pg-boss` for asynchronous handling of heavy fiscal tasks (Captura, Manifestação, Download).

## Core Layers
1. **Domain Layer**: Contains business rules, entities, and interfaces (e.g., `NFeEventProvider`). No dependencies on frameworks.
2. **Application Layer**: Use cases that orchestrate domain logic (e.g., `SefazCaptureService`).
3. **Infrastructure Layer**: Concrete implementations of domain interfaces (e.g., `SefazSoapAdapter`, `PrismaClient`).
4. **Presentation Layer**: Next.js App Router (UI Components and API Route Handlers).

## Data Flow
- **Request Lifecycle**: Middleware -> NextAuth (Session) -> RBAC Guard -> API Handler -> Application Service -> Database.
- **Fiscal Flow**: Scheduler -> pg-boss Job -> Infrastructure Adapter -> External API (SEFAZ) -> Domain Event -> Database Update.

## Security Architecture
- **Tenant Isolation**: Mandatory `tenantId` check in `withAuth` and Prisma queries.
- **Hierarchical Visibility**: Recursive or level-based filtering in user and client listing.
- **MFA Enforcement**: Required for all admin-level roles.
