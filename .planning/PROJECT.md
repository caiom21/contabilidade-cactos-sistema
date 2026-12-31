# Renova Contabilidade — Project Snapshot

## What This Is

Sistema de gestão contábil multitenant para organizar clientes, carteiras, setores e demandas, capturar documentos fiscais (NF-e/NFS-e) e apoiar auditorias e cálculos tributários.

## Core Value

Centralizar a operação fiscal do escritório com captura rastreável, dados por cliente e auditorias que preservem a precisão monetária em centavos.

## Current System State

- **Branch publicada:** `staging`; última atualização registrada: `87ae9d0`.
- **Versão do pacote:** `0.1.0` em `package.json`. O repositório ainda tem identificadores de release divergentes (`v11.4` em documentação/estado e funcionalidades anotadas como `v12.0`); não tratar esses rótulos como uma versão oficial única.
- **Stack:** Next.js 16.2.4, React 19, TypeScript, Prisma 5, Supabase/PostgreSQL e Storage, Tailwind CSS 4, TanStack Query 5 e NextAuth v5.
- **Tenancy e acesso:** clientes, carteiras e setores com controles RBAC; operações fiscais usam escopo de acesso por cliente.

## Requirements

### Validated

- ✓ Captura automatizada de NF-e via coletor fiscal/SEFAZ e certificado do cliente.
- ✓ Captura de NFS-e Nacional via ADN, com mTLS, acompanhamento de NSU, deduplicação e persistência dos dados fiscais.
- ✓ Parsing de XML para NF-e e NFS-e e execução de auditoria fiscal.
- ✓ Motor de cálculo e auditoria com valores monetários em centavos (`BigInt`) e taxas em basis points.
- ✓ Dashboard fiscal, relatório de conferência e exportação ZIP de documentos selecionados.
- ✓ Gestão de clientes, carteiras/setores e demandas com isolamento de acesso por cliente.
- ✓ Página Documentos responsiva: tabela em telas largas, cartões em telas menores, busca e filtros de cliente, carteira, categoria, status, tipo e vencimento.
- ✓ Downloads individuais e em lote com autorização; arquivos em verificação ou bloqueados não são liberados para download.
- ✓ Visualização de XML e controle de acesso a links assinados de curta duração.
- ✓ OCR de DANFE em PDF disponível em parser/endpoint Gemini; o fluxo completo de uso pela interface ainda requer integração e validação.

### Active

- [ ] Integrar o endpoint de OCR de DANFE ao fluxo da interface de documentos e validar o ciclo completo de revisão.
- [ ] Retomar a fase 3.6 registrada em `.planning/STATE.md`: revisão/conclusão do RBAC granular e da hierarquia multitenant.
- [ ] Harmonizar os rótulos de versão do `README.md`, `.planning/STATE.md` e `package.json`.

### Out of Scope

- Gestão de folha de pagamento.
- Emissão de notas fiscais de venda; o foco permanece na gestão e auditoria de documentos fiscais.

## Context

- A página Documentos consulta a API paginada e oferece filtros conectados aos campos persistidos. Busca textual cobre arquivo, cliente, CNPJ, categoria e chaves fiscais.
- O filtro de vencimento usa intervalo inclusivo no fim; a paginação informa total e permite escolher 20, 50 ou 100 itens.
- A exportação ZIP aceita até 50 documentos por lote e não deve retornar sucesso com arquivos omitidos.
- O endpoint de OCR usa Gemini 1.5 Flash; o buffer PDF é processado em memória e limpo após a extração.
- A captura NFS-e depende de certificado válido e de conectividade com o Ambiente Nacional; o build local não valida credenciais ou serviços externos.

## Constraints

- **Precisão:** cálculos monetários devem usar `BigInt` em centavos; evitar ponto flutuante em valores fiscais persistidos.
- **Storage:** links assinados têm TTL de 900 segundos.
- **Segurança:** aplicar RBAC e escopo multitenant nas consultas, visualizações e downloads.
- **Certificados:** material sensível deve permanecer protegido e ser processado em memória sempre que possível.
- **Arquivos:** não disponibilizar documentos em quarentena ou bloqueados antes de concluída a verificação.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Valores monetários em `BigInt` | Evitar erro de arredondamento em cálculos fiscais. | ✓ Mantido |
| Carteiras vinculadas à gestão por setores | Organizar acesso e operação dos clientes. | ✓ Implementado |
| NFS-e via ADN com mTLS | Suportar captura nacional e rastreio incremental por NSU. | ✓ Implementado |
| Exportação ZIP limitada a 50 documentos | Controlar tamanho do processamento e evitar falhas parciais. | ✓ Aplicado |

## Latest Verification

Verificado em **2026-12-31**, no commit `87ae9d0`:

- `npm run type-check` — aprovado.
- `npm run test:ci` — 11 suítes, 50 testes aprovados.
- `npm run build` — aprovado com variáveis locais fictícias do Supabase; integrações externas não foram exercitadas.
- ESLint direcionado aos arquivos alterados — zero erros e três avisos preexistentes na rota de documentos.

---
*Last updated: 2026-12-31 after Documents UX and functional-flow reform.*
