# Stack

## Core Technologies
- **Framework**: Next.js 15+ (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL (via Supabase)
- **ORM**: Prisma
- **Styling**: Tailwind CSS, Shadcn UI
- **Auth**: NextAuth.js (v5 beta)
- **State Management**: Zustand
- **Data Fetching**: TanStack Query (React Query)
- **Icons**: Lucide React

## Utilities
- **Money Handling**: BigInt (cents) and Basis Points for precision.
- **Form Management**: React Hook Form with Zod validation.
- **PDF Generation**: jsPDF, React-PDF.
- **Date Handling**: date-fns.
- **Cryptography**: node:crypto, node-forge (AES-256-GCM for certificates).
- **XML Parsing**: fast-xml-parser.

## Infrastructure
- **Hosting**: Netlify (indicated by `netlify.toml`).
- **Storage**: Supabase Storage (Presigned URLs with 15min TTL).
- **Automation**: GitHub Actions (expected), Playwright for scraping/e2e.
