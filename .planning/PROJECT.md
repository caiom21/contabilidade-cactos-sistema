# Cactos Contabilidade - Sistema de Gestão Contábil

## What This Is

Sistema de gestão contábil automatizado focado em captura e auditoria de documentos fiscais (NFe e NFSe). O sistema permite a contadores gerenciar carteiras de clientes, automatizar a captura de documentos via SEFAZ e realizar auditorias de divergências fiscais com precisão monetária de 100%.

## Core Value

Automatização da captura e auditoria fiscal com 100% de precisão, eliminando erros manuais e garantindo compliance.

## Requirements

### Validated

- ✓ Captura automatizada de NFe via Engine de Captura.
- ✓ Auditoria fiscal de NFe com cálculos em centavos (BigInt).
- ✓ Dashboard fiscal com indicadores de divergência e recuperação.
- ✓ Exportação em lote (ZIP) de documentos selecionados.
- ✓ Visualizador de XML integrado.

### Active

- [ ] Refatoração de Setores e Carteiras para gestão unificada.
- [ ] Integração com NFS-e (Ambiente Nacional).
- [ ] Implementação de OCR via Gemini 1.5 Flash para DANFEs em PDF.

### Out of Scope

- Gestão de folha de pagamento (Deferred).
- Emissão de notas fiscais de venda (Focus is on management/audit).

## Context

- **Stack**: Next.js 16, Prisma, Supabase (PostgreSQL), Tailwind CSS.
- **Ambiente**: Multitenant com isolamento por carteira e RLS.
- **Legado**: O sistema está migrando de fluxos manuais para uma arquitetura baseada em eventos e auditoria automatizada.

## Constraints

- **Precisão**: Todos os cálculos monetários devem usar BigInt (centavos) e Basis Points.
- **Performance**: URLs de storage devem ter TTL de 900s.
- **Segurança**: RBAC granular com isolamento multitenant obrigatório.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Uso de BigInt | Evitar erros de arredondamento de ponto flutuante em impostos. | ✓ Good |
| Centralização em Setores | Simplificar a navegação e alinhar com a estrutura do Site_Cactos. | ✓ Good |
| Remoção de Contestações | Simplificar o fluxo operacional focando em dados brutos auditados. | ✓ Good |

---
*Last updated: 2026-05-06 after Phase 2.4 Refactoring*
