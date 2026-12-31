# Contabilidade Renova v11.4 — Fiscal Automation & NFS-e Integration

Sistema de gestão contábil inteligente com motor de cálculo tributário híbrido (**Motor Fiscal Renova**, implementado pela classe `CactosTaxEngine`), onboarding automatizado com Certificado A1, gestão multitenant baseada em Setores e captura nacional de NFS-e.

## 🚀 Versão Atual: v11.4 (Staging)

Esta versão consolida a autonomia tributária do sistema com operações híbridas (NF-e/NFS-e) e introduz o ambiente nacional de captura de notas de serviço.

### Destaques da v11.4:
- **Motor Fiscal Renova**: Motor local especializado em RICMS-PE e ISS (BigInt/Centavos), implementado pela classe `CactosTaxEngine`.
- **Integração NFS-e Nacional**: Captura automática via ADN (mTLS) e ABRASF DPS parsing.
- **Gestão por Setores (RBAC)**: Distribuição de demandas e isolamento multitenant avançado.
- **Next.js 15 Ready**: Infraestrutura compatível com Turbopack e Route Handlers assíncronos.

## 🛠 Guia de Instalação e Build

### 1. Requisitos de Ambiente
Certifique-se de configurar as seguintes variáveis no seu `.env`:
- `DATABASE_URL`: PostgreSQL (Supabase).
- `AUTH_SECRET`: Chave para NextAuth.js v5.
- `RECEITAWS_TOKEN`: API para consulta de CNPJ.
- `SUPABASE_SERVICE_ROLE_KEY`: Acesso ao Storage e mTLS.

### 2. Sincronização e Dependências
```bash
npm install
npx prisma generate
npx prisma db push
```

### 3. Build de Produção
```bash
# Executa validação de tipos e compilação otimizada
npm run build
```

## 📂 Documentação Técnica (Obsidian e Docs)

A documentação detalhada da arquitetura e fluxos de negócio reside no diretório `Obsidian Vault/` e na pasta `docs/`. Principais referências:
- `docs/ARCHITECTURE.md`: Visão geral da autonomia tributária e arquitetura do sistema.
- `docs/API.md`: Documentação das rotas de integração e endpoints.
- `Obsidian Vault/Projeto_Cactos/Atomos/NfseCaptureService.md`: Detalhamento da captura via Ambiente de Dados Nacional.

---

## 🔐 Segurança e Compliance

- **One-Click Onboarding (v11.1)**: Extração automática de metadados (CNPJ, Razão Social) diretamente de certificados A1 (X.509/ICP-Brasil) em memória, eliminando preenchimento manual redundante.
- **Zero-Disk Policy**: Processamento de certificados digitais exclusivamente em RAM com limpeza imediata de buffers (`Buffer.fill(0)`) após uso.
- **Fiscal Automation v11.0**: Arquitetura baseada em BigInt e Basis Points para precisão centesimal absoluta em cálculos tributários.
- **Multitenant Portfolio**: Gestão granular de clientes com isolamento de dados via RLS e validação de permissões por `portfolio_id`.
- **Type Check**: `npx tsc --noEmit` (O diretório `src/` deve permanecer 100% livre de erros).

## 🧪 Qualidade

- **Testes Unitários**: `npm run test` (Jest).
- **Testes E2E**: `npx cypress open` (Cypress).
- **Type Check**: `npx tsc --noEmit` (O diretório `src/` deve permanecer 100% livre de erros).
