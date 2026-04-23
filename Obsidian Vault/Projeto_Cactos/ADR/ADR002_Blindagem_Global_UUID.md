# ADR002: Blindagem Global de UUID (Stability Shield)

- **Data**: 2026-04-22 (Implementado na v6.0)
- **Status**: Aceito
- **Contexto**: O sistema apresentava instabilidade e erros de runtime (Internal Server Error 500) quando rotas dinâmicas ou APIs recebiam identificadores mal-formados que não coincidiam com o formato UUID esperado pelo Prisma.

## Decisão
Implementar uma camada de validação obrigatória de UUID (`regex` rigoroso) em todos os handlers de API (`route.ts`) e componentes de página (`page.tsx`) antes de qualquer consulta ao banco de dados.

## Razões
1. **Estabilidade**: Evita que o motor do Prisma dispare exceções críticas ao tentar realizar cast de strings inválidas.
2. **Segurança**: Previne tentativas de injeção ou exploração através de strings arbitrárias em parâmetros de rota.
3. **UX**: Permite retornar erros limpos (404 Not Found) ou redirecionamentos elegantes em vez de quebrar a aplicação.

## Consequências
- Todos os novos endpoints dinâmicos devem incluir obrigatoriamente a verificação `isUuid`.
- As rotas do Next.js agora seguem o padrão de acesso assíncrono aos parâmetros (`await params`).
- APIs agora retornam mensagens padronizadas em caso de identificadores inválidos.
