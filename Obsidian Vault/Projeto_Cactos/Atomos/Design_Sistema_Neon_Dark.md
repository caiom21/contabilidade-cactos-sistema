# Design System: Neon Dark (v6.0)

O sistema de design "Neon Dark" foca em alta performance, acessibilidade e uma estética premium baseada em contraste e transparência (Glassmorphism).

## 🎨 Paleta de Cores (Tokens HSL)

Utilizamos HSL para manipulação dinâmica de opacidade via CSS Variables.

| Nome | Valor Hex | HSL Token | Aplicação |
| :--- | :--- | :--- | :--- |
| **Neon Green** | `#00FF41` | `135 100% 50%` | Ações principais, bordas ativas, acentos. |
| **Deep Background** | `#0A0A0A` | `0 0% 4%` | Camada base do sistema. |
| **Surface** | `#1A1A1A` | `0 0% 10%` | Cards, painéis e elementos flutuantes. |
| **Muted Text**| `#A1A1AA` | `240 5% 65%` | Descrições e labels secundários. |

## 🧪 Mecanismos de Design

### 1. Glassmorphism (`.glass`)
Efeito de vidro fosco aplicado em modais e tabelas.
- **Implementação**:
  ```css
  .glass {
    background: rgba(26, 26, 26, 0.7);
    backdrop-filter: blur(12px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.05);
  }
  ```

### 2. Adaptive Table
Componente inteligente que alterna entre tabela (Desktop) e Grid de Cards (Mobile).
- **Desktop**: Renderiza via etiquetas semânticas standard (`<table>`, `<thead>`).
- **Mobile**: Converte cada linha em um card interativo com labels verticais.
- **Micro-interação**: Efeito `active:scale-[0.98]` em dispositivos touch para feedback tátil.

### 3. Neon Glow Utility
Utilizado para destacar elementos críticos ou selecionados.
```css
.glow-accent {
  box-shadow: 0 0 15px rgba(0, 255, 65, 0.15);
  border-color: #00FF41;
}
```

## 📐 Grid 8pt
Todo o espaçamento (`gap`, `padding`, `margin`) deve ser múltiplo de 8px (0.5rem), seguindo as utilitárias do Tailwind (ex: `p-4`, `gap-8`).
