import os
import re

SKILLS_DIR = "/home/caio-miranda/.gemini/antigravity/skills/"

TRANSLATIONS = {
    "gsd-add-tests": "Gera testes para uma fase concluída com base nos critérios de UAT e na implementação.",
    "gsd-ai-integration-phase": "Gera um contrato de design AI-SPEC.md para fases que envolvem a construção de sistemas de IA.",
    "gsd-audit-fix": "Pipeline autônomo de auditoria para correção — encontra problemas, classifica, corrige, testa e commita.",
    "gsd-audit-milestone": "Audita a conclusão de marcos (milestones) em relação à intenção original antes de arquivar.",
    "gsd-audit-uat": "Auditoria entre fases de todos os itens de UAT e verificação pendentes.",
    "gsd-autonomous": "Executa todas as fases restantes de forma autônoma — discussão→planejamento→execução por fase.",
    "gsd-capture": "Captura ideias, tarefas, notas e sementes para seus destinos.",
    "gsd-cleanup": "Arquiva diretórios de fase acumulados de marcos concluídos.",
    "gsd-code-review": "Revisa arquivos fonte alterados durante uma fase em busca de bugs, problemas de segurança e qualidade de código.",
    "gsd-complete-milestone": "Arquiva o marco concluído e prepara para a próxima versão.",
    "gsd-config": "Configura os ajustes do GSD — alternadores de fluxo de trabalho, botões avançados, integrações e perfil do modelo.",
    "gsd-debug": "Depuração sistemática com estado persistente entre reinicializações de contexto.",
    "gsd-discuss-phase": "Reúne o contexto da fase por meio de questionamentos adaptativos antes do planejamento.",
    "gsd-docs-update": "Gera ou atualiza a documentação do projeto verificada em relação à base de código.",
    "gsd-eval-review": "Audita a cobertura de avaliação de uma fase de IA executada e produz um plano de remediação EVAL-REVIEW.md.",
    "gsd-execute-phase": "Executa todos os planos em uma fase com paralelização baseada em ondas.",
    "gsd-explore": "Ideação socrática e roteamento de ideias — pense sobre as ideias antes de se comprometer com planos.",
    "gsd-extract-learnings": "Extrai decisões, lições, padrões e surpresas de artefatos de fases concluídas.",
    "gsd-fast": "Executa uma tarefa trivial inline — sem subagentes, sem sobrecarga de planejamento.",
    "gsd-forensics": "Investigação post-mortem para fluxos de trabalho GSD com falha — diagnostica o que deu errado.",
    "gsd-graphify": "Constrói, consulta e inspeciona o grafo de conhecimento do projeto em .planning/graphs/.",
    "gsd-health": "Diagnostica a saúde do diretório de planejamento e, opcionalmente, repara problemas.",
    "gsd-help": "Mostra os comandos GSD disponíveis e o guia de uso.",
    "gsd-import": "Ingere planos externos com detecção de conflitos em relação às decisões do projeto antes de escrever qualquer coisa.",
    "gsd-inbox": "Triagem e revisão de issues e PRs abertos no GitHub em relação aos templates do projeto e diretrizes de contribuição.",
    "gsd-ingest-docs": "Inicializa ou mescla uma configuração .planning/ a partir de ADRs, PRDs, SPECs e documentos existentes em um repositório.",
    "gsd-manager": "Centro de comando interativo para gerenciar múltiplas fases a partir de um terminal.",
    "gsd-map-codebase": "Analisa a base de código com agentes mapeadores paralelos para produzir documentos em .planning/codebase/.",
    "gsd-milestone-summary": "Gera um resumo abrangente do projeto a partir de artefatos de marcos para onboarding e revisão da equipe.",
    "gsd-new-milestone": "Inicia um novo ciclo de marco — atualiza PROJECT.md e roteia para os requisitos.",
    "gsd-new-project": "Inicializa um novo projeto com coleta profunda de contexto e criação do PROJECT.md.",
    "gsd-ns-context": "inteligência da base de código | mapear grafar docs aprendizados",
    "gsd-ns-ideate": "captura de ideação | explorar rascunhar spike spec capturar",
    "gsd-ns-manage": "gerenciar espaço de trabalho | fluxos thread atualizar enviar inbox",
    "gsd-ns-project": "ciclo de vida do projeto | marcos auditorias resumo",
    "gsd-ns-review": "portões de qualidade | revisão de código depurar auditoria segurança avaliação ui",
    "gsd-ns-workflow": "fluxo de trabalho | discutir planejar executar verificar fase progresso",
    "gsd-pause-work": "Cria uma entrega de contexto ao pausar o trabalho no meio da fase.",
    "gsd-phase": "CRUD para fases no ROADMAP.md — adicionar, inserir, remover ou editar fases.",
    "gsd-plan-phase": "Cria um plano de fase detalhado (PLAN.md) com loop de verificação.",
    "gsd-plan-review-convergence": "Loop de convergência de planos entre IAs — replaneja com feedback de revisão até que nenhum problema de ALTO risco permaneça.",
    "gsd-pr-branch": "Cria uma branch de PR limpa filtrando commits de .planning/ — pronta para revisão de código.",
    "gsd-profile-user": "Gera o perfil comportamental do desenvolvedor e cria artefatos detectáveis pelo Claude.",
    "gsd-progress": "Verifica o progresso, avança o fluxo de trabalho ou despacha intenção livre — o comando situacional unificado do GSD.",
    "gsd-quick": "Executa uma tarefa rápida com garantias GSD (commits atômicos, rastreamento de estado), mas pula agentes opcionais.",
    "gsd-resume-work": "Retoma o trabalho de uma sessão anterior com restauração total de contexto.",
    "gsd-review": "Solicita revisão por pares entre IAs de planos de fase a partir de CLIs de IA externas.",
    "gsd-review-backlog": "Revisa e promove itens do backlog para o marco ativo.",
    "gsd-secure-phase": "Verifica retroativamente as mitigações de ameaças para uma fase concluída.",
    "gsd-settings": "Configura os alternadores de fluxo de trabalho do GSD e o perfil do modelo.",
    "gsd-ship": "Cria PR, executa revisão e prepara para o merge após a aprovação na verificação.",
    "gsd-sketch": "Rascunha ideias de UI/design com mockups HTML descartáveis, ou propõe o que rascunhar a seguir (modo frontier).",
    "gsd-spec-phase": "Esclarece O QUE uma fase entrega com pontuação de ambiguidade; produz um SPEC.md antes de discuss-phase.",
    "gsd-spike": "Explora uma ideia através de exploração experimental, ou propõe o que explorar a seguir (modo frontier).",
    "gsd-stats": "Exibe estatísticas do projeto — fases, planos, requisitos, métricas git e linha do tempo.",
    "gsd-thread": "Gerencia threads de contexto persistentes para trabalho entre sessões.",
    "gsd-ui-phase": "Gera o contrato de design de UI (UI-SPEC.md) para fases de frontend.",
    "gsd-ui-review": "Auditoria visual retroativa de 6 pilares do código frontend implementado.",
    "gsd-ultraplan-phase": "[BETA] Delega a fase de planejamento para a nuvem ultraplan do Claude Code; revise no navegador e importe de volta.",
    "gsd-undo": "Reversão segura do git. Reverte commits de fase ou plano usando o manifesto da fase com verificações de dependência.",
    "gsd-update": "Atualiza o GSD para a versão mais recente com exibição do changelog.",
    "gsd-validate-phase": "Audita retroativamente e preenche lacunas de validação de Nyquist para uma fase concluída.",
    "gsd-verify-work": "Valida recursos construídos por meio de UAT conversacional.",
    "gsd-workspace": "Gerencia espaços de trabalho GSD — criar, listar ou remover ambientes de trabalho isolados.",
    "gsd-workstreams": "Gerencia fluxos de trabalho paralelos — listar, criar, alternar, status, progresso, concluir e retomar.",
}

def translate_skill(skill_name):
    skill_path = os.path.join(SKILLS_DIR, skill_name, "SKILL.md")
    if not os.path.exists(skill_path):
        return

    with open(skill_path, "r", encoding="utf-8") as f:
        content = f.read()

    if skill_name in TRANSLATIONS:
        new_description = TRANSLATIONS[skill_name]
        # Regex to handle quoted or unquoted description in YAML
        pattern = r'(description:\s*)(?:"[^"]*"|\'[^\']*\'|[^\n]+)'
        new_content = re.sub(pattern, rf'\1"{new_description}"', content, count=1)

        with open(skill_path, "w", encoding="utf-8") as f:
            f.write(new_content)
        print(f"Translated {skill_name}")

if __name__ == "__main__":
    if os.path.exists(SKILLS_DIR):
        for skill_dir in os.listdir(SKILLS_DIR):
            if skill_dir.startswith("gsd-"):
                translate_skill(skill_dir)
