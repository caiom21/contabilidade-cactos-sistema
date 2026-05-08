---
status: investigating
trigger: "pagina em branco, existem 20 documentos, 3 clientes mas na pagina de documentos nao carrega esses dados"
created: "2026-05-07"
updated: "2026-05-07"
symptoms:
  expected: "Página de documentos deve carregar listagem para o usuário ADM"
  actual: "Página exibe 'Nenhum documento encontrado' ou fica em branco. Logs mostram 401 Unauthorized em múltiplas APIs e erro de tabela faltante 'mv_client_compliance'."
  errors:
    - "api/categories: 401 Unauthorized"
    - "api/clients: 401 Unauthorized"
    - "api/documents: 401 Unauthorized"
    - "api/portfolios: 401 Unauthorized"
    - "prisma:error: relation 'mv_client_compliance' does not exist"
  timeline: "Detectado após logar como ADM na página de documentos"
  reproduction: "Logar como ADM e acessar /documentos"
---

# Investigation

## Current Focus
- hypothesis: "O erro 401 é causado por falha na descoberta de sessão pelo Next-Auth v5/Next.js 16, e o erro SQL indica que as migrations ou views materializadas não foram aplicadas."
- next_action: "Investigar por que o withAuth está retornando 401 e verificar o estado das tabelas no banco de dados."

## Evidence
- timestamp: "2026-05-07T16:21:00Z"
  action: "Análise inicial dos logs do usuário"
  finding: "Múltiplas rotas de API retornando 401 sugere falha global no withAuth ou no middleware de autenticação. O erro 42P01 indica falta de uma view materializada no Postgres."

## Eliminated
(none yet)

## Resolution
(none yet)
