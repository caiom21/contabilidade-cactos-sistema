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

- **Zero-Disk Policy**: Dados sensíveis e PFX de certificados nunca tocam o disco; processamento em memória com limpeza imediata (`buffer.fill(0)`).
- **Multitenancy Estrito**: Isolamento por `portfolio_id` em todas as queries de negócio.
- **Auditoria**: Log completo de ações administrativas e fiscais na tabela `audit_logs`.

## 🧪 Qualidade

- **Testes Unitários**: `npm run test` (Jest).
- **Testes E2E**: `npx cypress open` (Cypress).
- **Type Check**: `npx tsc --noEmit` (O diretório `src/` deve permanecer 100% livre de erros).
