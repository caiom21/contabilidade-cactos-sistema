---
tipo: regra
modulo: ui
tecnologia: CSS, Tailwind
tags: [NeonDark, Glassmorphism, UI]
---
# [[DesignSystem_NeonDark]]

## Objetivo
Estabelecer a especificação visual e a experiência do usuário (UX) focada em alta legibilidade, contraste em ambientes escuros e performance interativa.

## Mecânica Técnica

- **Entradas:**
  - Tokens HSL (ex: `--accent: 135 100% 50%` para Neon Green `#00FF41`).
  - Efeitos CSS: `backdrop-filter: blur`, `box-shadow`.
- **Lógica/Matemática:**
  - **Grid 8pt:** Todo espaçamento (`gap`, `padding`, `margin`) é múltiplo de 8px (0.5rem), controlado pelas utilitárias do Tailwind (ex: `p-4`, `gap-8`).
  - **Adaptive Table:** Em desktop (>1024px) renderiza `<table>`. Em mobile (<1024px), mapeia cada linha em um grid flexível (Cards).
- **Segurança:** 
  - N/A (Efeito visual sem restrições em memória).
- **Aplicações:** 
  - Camada de view principal, renderizada via `globals.css` e componentes como `AdaptiveTable`. Utiliza `Glassmorphism` (fundo com opacidade e desfoque) para destacar modais e tabelas.

## Relacionamentos
- **Regra de Negócio:** [[UX_Premium_System]]
- **Dependência Técnica:** [[Tailwind_Globals]]
- **Componente:** [[React_AdaptiveTable]]
