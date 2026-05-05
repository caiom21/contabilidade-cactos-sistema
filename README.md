# Contabilidade Cactos v11.1 — Fiscal Automation & Technical Contestation

Sistema de gestão contábil inteligente com motor de cálculo tributário proprietário (**CactosTaxEngine**), onboarding automatizado com Certificado A1 e módulo de contestação técnica em lote.

## 🚀 Versão Atual: v11.1 (Staging)

Esta versão consolida a autonomia tributária do sistema, eliminando dependências externas (Systax/Econet) e introduzindo a composição de documentos em memória.

### Destaques da v11.1:
- **CactosTaxEngine**: Motor local especializado em RICMS-PE (BigInt/Centavos).
- **Contestação em Lote**: Geração de PDFs agregados em memória RAM (Zero-Disk Policy).
- **Onboarding A1**: Fluxo guiado para captura automática de XMLs via mTLS SEFAZ.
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

## 📂 Documentação Técnica (Obsidian)

A documentação detalhada da arquitetura e fluxos de negócio reside no diretório `Obsidian Vault/`. Principais referências:
- [[SDD_Contabilidade_Cactos_v11]]: Visão geral da autonomia tributária.
- [[v11_1_Contestacao_Lote_PDF]]: Detalhamento do módulo de composição em lote.
- [[ContestationPdfComposer]]: Especificação técnica da geração de PDF.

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
