# Contabilidade Cactos v5.0 — SDD Implementation

Sistema de gestão contábil inteligente com arquitetura multitenant, taxonomia hierárquica e motor de cálculo tributário imutável.

## 🚀 Guia de Migração (v4 -> v5)

Este repositório foi atualizado para a arquitetura **SDD v5.0**. Siga os passos abaixo para migrar sua base de dados existente no Supabase:

### 1. Preparação do Banco de Dados
Certifique-se de que a extensão `pg_cron` está habilitada no seu projeto Supabase:
- Vá em **Database** -> **Extensions** -> Pesquise por `pg_cron` e ative.

### 2. Execução das Migrações
Execute os scripts SQL localizados em `prisma/migrations/` no **SQL Editor** do Supabase, seguindo a ordem numérica estrita:

1.  `001_client_portfolios.sql` - Estrutura de multitenancy.
2.  `002_document_categories.sql` - Taxonomia hierárquica.
3.  `003_granular_permissions.sql` - RBAC fino.
4.  `004_calculation_sheets.sql` - Engine de cálculos.
5.  `005_extra_metadata_documents.sql` - Metadados flexíveis.
6.  `006_rbac_functions.sql` - Funções de segurança SQL.
7.  `007_lifecycle_triggers.sql` - Imutabilidade e arquivamento.
8.  `008_materialized_views.sql` - Otimização do Dashboard.
9.  `009_pg_cron_schedule.sql` - Agendamento de tarefas.
10. `010_data_migration_v4_v5.sql` - **Migração de dados legados**.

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
