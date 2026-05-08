# Getting Started

Welcome to the Cactos Contabilidade project. This guide will help you set up your local development environment.

## Prerequisites
- **Node.js**: v18.17 or newer.
- **npm**: v9 or newer.
- **Supabase CLI** (optional, but recommended for local DB manipulation).
- A valid **A1 Digital Certificate** (.pfx) if testing SEFAZ/ADN integration locally.

## Initial Setup

1. **Clone the repository**:
   Ensure you have access to the internal Git repository and clone it to your workspace.

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment Variables**:
   Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
   Fill in the required variables:
   - `DATABASE_URL`: Your Supabase PostgreSQL connection string.
   - `AUTH_SECRET`: Generate one using `openssl rand -base64 32`.
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

4. **Database Sync**:
   Push the schema to your development database:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
   *(Note: For production, we use `npx prisma migrate deploy`)*

5. **Run the Development Server**:
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:3000`.

## Next Steps
- Review [ARCHITECTURE.md](./ARCHITECTURE.md) to understand the system components.
- Check [DEVELOPMENT.md](./DEVELOPMENT.md) for coding standards.
