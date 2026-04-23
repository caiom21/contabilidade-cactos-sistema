# Contabilidade Cactos v5.0 — SDD Implementation

Sistema de gestão contábil inteligente com arquitetura multitenant, taxonomia hierárquica e motor de cálculo tributário imutável.

## 🚀 Guia de Migração (v4 -> v5)

Este repositório foi atualizado para a arquitetura **SDD v5.0**. Siga os passos abaixo para migrar sua base de dados existente no Supabase:

### 1. Preparação e Padronização
O sistema agora utiliza o padrão **UUID Nativo** do PostgreSQL para todos os identificadores. 
- Certifique-se de que a extensão `pg_cron` está habilitada no seu projeto Supabase (Database -> Extensions).
- Verifique se a variável `DATABASE_URL` no seu `.env` está apontando para o banco remoto.

### 2. Sincronização Automática
Em vez de executar múltiplos scripts manuais, utilize o fluxo consolidado:

```bash
# Sincroniza o esquema (Tabelas e Índices)
npx prisma db push --accept-data-loss

# Aplica Lógica SQL Avançada (Triggers, Functions, Views)
npx prisma db execute --file prisma/migrations/v5_logic_only.sql

# Popula o banco com dados de teste v5.0
npx prisma db execute --file prisma/seed_v5.sql
```

> [!IMPORTANT]
> O script `v5_logic_only.sql` contém o motor de permissões (RBAC) e triggers de auditoria vitais para o funcionamento do sistema. Não pule esta etapa.

### 3. Variáveis de Ambiente
Atualize seu `.env` com as novas chaves necessárias:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
# Fallback para cron (opcional se pg_cron estiver ativo)
CRON_SECRET=...
```

---

## Principais Funcionalidades v5.0

- **Carteiras de Clientes (Multitenancy)**: Isolamento total entre contadores.
- **Taxonomia Hieárquica**: Categorização de documentos em até 3 níveis.
- **Cálculos Tributários Imutáveis**: Histórico fiel de fórmulas e status de aprovação.
- **Dashboard em Tempo Real**: Métricas de compliance baseadas em Materialized Views.
- **Segurança Avançada**: RBAC dinâmico e Auditoria com hashing encadeado.

## Desenvolvimento Local

```bash
npm install
npx prisma generate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)
