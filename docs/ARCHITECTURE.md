# Cactos Architecture

## System Overview
Cactos Contabilidade is a Next.js 16 App Router application designed for high-performance fiscal automation. It features a proprietary hybrid tax engine (**CactosTaxEngine**) and a robust document extraction pipeline.

## Core Components

### 1. Capture Engine
A specialized pipeline for capturing fiscal documents automatically.
- **SefazCaptureService**: Responsible for fetching NF-e documents from the state SEFAZ using A1 Certificates (mTLS).
- **NfseCaptureService**: Integrates with the Ambiente de Dados Nacional (ADN) for NFS-e extraction, following ABRASF DPS standards.

### 2. Tax Engine (CactosTaxEngine)
An autonomous calculation engine isolated from external APIs.
- Built strictly with `BigInt` for 100% precision in monetary math (centavos/basis points).
- Supports dynamic NCM tables and specific PE state rules (Antecipação Parcial, Diferencial de Alíquota, ST).
- Recently updated to support ISS and federal retentions (hybrid NF-e/NFS-e).

### 3. Database Layer
Managed via **Prisma** ORM and backed by **Supabase** (PostgreSQL).
- Multi-tenant architecture isolated by `Portfolio` and `Sector`.
- Row Level Security (RLS) policies enforce data isolation for uploaded assets (Supabase Storage).

### 4. RBAC & Demands
- Role-based Access Control (`ADMIN`, `MANAGER`, `COLLABORATOR`, `REQUESTER`).
- Centralized `Sector` mechanics to map demands to the right team members.
- Broadcast capabilities for portfolio-wide and sector-wide communications.

## Design Patterns
- **Services**: Business logic resides in `src/lib/services/`.
- **Adapters**: Used in the tax engine to convert raw parser data into unified inputs.
- **Strategies**: The document parser uses the Strategy pattern to handle different XML formats (`NFeV4Strategy`, `NfseNationalStrategy`).
