# Codebase Stack

## Core Technologies
- **Framework**: Next.js 16.2.4 (App Router)
- **Language**: TypeScript 5.x
- **Runtime**: Node.js (Serverless compatible)

## Data & Persistence
- **ORM**: Prisma 5.22.0
- **Database**: PostgreSQL (via Supabase)
- **State Management**: Zustand 5.x (Client-side), React Query 5.x (Server-state)
- **Queuing**: pg-boss 12.x (Database-backed background jobs)

## UI & Styling
- **CSS Framework**: Tailwind CSS 4.x
- **Components**: Shadcn/UI (Radix-based)
- **Icons**: Lucide React
- **Validation**: Zod 4.x (Schema validation for forms and APIs)

## Authentication & Security
- **Auth Library**: NextAuth.js v5 (Beta)
- **Encryption**: Bcryptjs (Standard), Argon2 (Legacy support), node-forge (mTLS/Fiscal)
- **MFA**: OTPAuth (TOTP)
- **Authorization**: Granular RBAC (v3.6) with Multi-tenancy isolation

## Fiscal & Integration
- **Communication**: Axios, Undici (mTLS Support)
- **XML Processing**: fast-xml-parser, xml-crypto, @xmldom/xmldom
- **PDF Generation**: jspdf, pdf-lib

## Testing & Quality
- **Unit/Integration**: Jest + React Testing Library
- **End-to-End**: Playwright, Cypress
- **Documentation**: Storybook 8.x
- **Linting**: ESLint, Prettier, Commitlint
