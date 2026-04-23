# Design System: Neon Dark (v6.0)

Especificação visual e de experiência do usuário para o sistema Contabilidade Cactos.

## 🎨 Paleta de Cores
O sistema utiliza uma abordagem de alto contraste e foco em legibilidade em ambientes escuros.

| Papel | Hex | Variável CSS | Uso |
| :--- | :--- | :--- | :--- |
| **Background** | `#1A1D23` | `--background` | Fundo principal da aplicação |
| **Foreground** | `#F8F9FA` | `--foreground` | Texto principal e ícones |
| **Primary/Accent** | `#00FF41` | `--accent` | Ações principais, bordas neon e estados ativos |
| **Secondary** | `#2D3139` | `--secondary` | Superfícies secundárias, inputs |
| **Destructive** | `#FF4D5E` | `--destructive`| Erros, deleções e alertas críticos |

## 🧪 Efeitos e Mecanismos

### Glassmorphism
Utilizado em barras laterais, modais e tabelas para criar profundidade.
- **Base**: `bg-black/40`
- **Blur**: `backdrop-blur-xl`
- **Border**: `border-white/5`

### Neon Glow
Efeito de brilho aplicado a elementos de destaque.
- **Neon Border**: `shadow-[0_0_15px_rgba(0,255,65,0.1)]`
- **Strong Glow**: `0 0 35px rgba(0, 255, 65, 0.6)`

## 📱 Componentes Adaptativos

### AdaptiveTable
Garante que grandes volumes de dados fiscais sejam legíveis em qualquer dispositivo.
- **Desktop (>1024px)**: Renderiza como `<table>` tradicional com cabeçalhos fixos e scroll horizontal se necessário.
- **Mobile (<1024px)**: Transforma cada linha em um `Card` independente com labels verticais, otimizando o scroll vertical.

## 🎞️ Animações (Micro-interactions)
Definidas no `globals.css`:
- **Glow**: Animação pulsante de brilho para botões de ação pendente.
- **Float**: Movimento sutil vertical para elementos de carregamento (Skeletons).
- **Pulse Subtle**: Utilizado em estados de sincronização em segundo plano.

---
*Referência: SDD_Premium_UX_v3.docx*
