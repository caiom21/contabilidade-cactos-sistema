<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Sub-agentes GSD

| Sub-agente | Descrição |
| :--- | :--- |
| **gsd-advisor-researcher** | Pesquisa uma única decisão em "área cinzenta" e retorna uma tabela comparativa estruturada com justificativas. |
| **gsd-ai-researcher** | Pesquisa a documentação oficial de frameworks de IA para fornecer orientações prontas para implementação (boas práticas, sintaxe e armadilhas). |
| **gsd-assumptions-analyzer** | Analisa profundamente a base de código para uma fase e retorna suposições estruturadas com evidências técnicas. |
| **gsd-code-fixer** | Aplica correções inteligentes baseadas nas descobertas do `REVIEW.md`, realizando commits atômicos para cada ajuste. |
| **gsd-code-reviewer** | Revisa arquivos fonte em busca de bugs, falhas de segurança e problemas de qualidade, gerando o relatório `REVIEW.md`. |
| **gsd-codebase-mapper** | Explora a base de código e gera documentos de análise estruturada sobre arquitetura, tecnologia e pontos de atenção. |
| **gsd-debug-session-manager** | Gerencia sessões complexas de depuração com múltiplos ciclos, lidando com checkpoints e aplicação de correções. |
| **gsd-debugger** | Investiga bugs usando o método científico, gerencia o estado da investigação e valida hipóteses de falha. |
| **gsd-doc-classifier** | Classifica documentos de planejamento (ADR, PRD, SPEC) e extrai metadados como escopo e referências cruzadas. |
| **gsd-doc-synthesizer** | Consolida múltiplos documentos de planejamento em um contexto único, resolvendo conflitos de precedência. |
| **gsd-doc-verifier** | Valida se as afirmações contidas nos documentos técnicos correspondem à realidade atual da base de código. |
| **gsd-doc-writer** | Responsável pela escrita e atualização da documentação técnica do projeto. |
| **gsd-domain-researcher** | Pesquisa o contexto de negócio e domínio real da aplicação para definir critérios de sucesso e modos de falha setoriais. |
| **gsd-eval-auditor** | Realiza uma auditoria retroativa da cobertura de testes e avaliações de IA em relação ao plano original (`AI-SPEC.md`). |
| **gsd-eval-planner** | Projeta estratégias de avaliação para fases de IA, definindo rubricas, ferramentas e conjuntos de dados de referência. |
| **gsd-executor** | Executa os planos de ação com commits atômicos, gerenciamento de estado e tratamento de desvios durante a implementação. |
| **gsd-framework-selector** | Apresenta uma matriz de decisão interativa para escolher o framework de IA/LLM mais adequado ao caso de uso. |
| **gsd-integration-checker** | Verifica a integração entre diferentes fases e garante que os fluxos de ponta a ponta (E2E) funcionem corretamente. |
| **gsd-intel-updater** | Analisa a base de código e atualiza os arquivos de inteligência técnica na pasta `.planning/intel/`. |
| **gsd-nyquist-auditor** | Preenche lacunas de validação gerando testes e verificando a cobertura dos requisitos técnicos da fase. |
| **gsd-pattern-mapper** | Identifica padrões de código existentes para garantir que novas implementações sigam as convenções locais. |
| **gsd-phase-researcher** | Realiza pesquisas técnicas preliminares sobre como implementar uma fase antes do início do planejamento. |
| **gsd-plan-checker** | Valida se um plano de ação é capaz de atingir os objetivos da fase antes de iniciar a execução. |
| **gsd-planner** | Cria planos de fase detalhados com quebra de tarefas, análise de dependências e critérios de verificação. |
| **gsd-project-researcher** | Pesquisa o ecossistema do domínio antes da criação do Roadmap do projeto. |
| **gsd-research-synthesizer** | Sintetiza resultados de múltiplas pesquisas paralelas em um resumo executivo (`SUMMARY.md`). |
| **gsd-roadmapper** | Cria o roteiro (Roadmap) do projeto com fases, requisitos e critérios de sucesso mapeados. |
| **gsd-security-auditor** | Verifica se as mitigações contra ameaças planejadas foram efetivamente implementadas no código. |
| **gsd-ui-auditor** | Realiza uma auditoria visual retroativa do frontend baseada em 6 pilares de qualidade de interface. |
| **gsd-ui-checker** | Valida se a implementação da interface respeita os contratos de design definidos no `UI-SPEC.md`. |
| **gsd-ui-researcher** | Produz o contrato de design (`UI-SPEC.md`) para fases de frontend, analisando o sistema de design existente. |
| **gsd-user-profiler** | Analisa o comportamento do desenvolvedor durante a sessão para ajustar o nível de suporte e proatividade. |
| **gsd-verifier** | Realiza a verificação final para garantir que a fase entregou o que foi prometido, gerando o `VERIFICATION.md`. |
