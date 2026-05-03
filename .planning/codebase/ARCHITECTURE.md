# Architecture

## High-Level Overview
The system follows a **Monolithic App Router** architecture (Next.js 15) with a clear separation between the **UI Layer**, **Service Layer**, and **Database Layer**.

## Layers

### 1. Presentation Layer (src/app, src/components)
- **App Router**: Handles routing, server-side data fetching, and layouts.
- **Components**: Atomic and domain-specific components using Shadcn UI.
- **Client State**: Zustand for global UI state and TanStack Query for server state.

### 2. Service/Business Layer (src/lib, src/tax-engine, src/audit)
- **Tax Engine**: Strategy-based calculation engine (`PernambucoTaxEngine`).
- **Fiscal Services**: Handles SEFAZ communication and XML parsing.
- **Onboarding**: Manages client setup and certificate encryption.

### 3. Data Layer (prisma, src/lib/db)
- **Prisma**: ORM for PostgreSQL.
- **Multitenancy**: Enforced via `portfolio_id` and `clientId` filters in queries.
- **Audit Logs**: Secure, hash-chained logs for traceability.

## Design Patterns
- **Strategy Pattern**: Used in `FiscalParserFactory` and `CactosTaxEngine`.
- **Adapter Pattern**: Used in `tax-engine/adapters` to transform DB models into engine inputs.
- **Singleton**: Prisma client and some service instances.
- **Job Orchestration**: Background jobs for SEFAZ capture.

## Security Architecture
- **Zero-Disk Policy**: A1 Certificates are never stored decrypted on disk; buffers are wiped in memory.
- **Presigned URLs**: 15-minute TTL for all storage access.
- **RBAC**: Role-Based Access Control integrated with NextAuth.
