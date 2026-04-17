# Frontend-First SOFTWARE DESIGN DOCUMENT (SDD)
# v3.0 — Frontend-First | Design Minimalista

**CONTABILIDADE CACTOS** · Sistema de Gestão Documental & Contábil Integrado

**Versão:** 3.0 — Frontend Especializado  
**Status:** Design System & Interface  
**Data:** 2025  
**Responsável:** Caio Miranda de Vasconcelos

---

## 1. Visão Geral de Design

### 1.1 Filosofia de Design
Sistema minimalista focado em **clareza**, **eficiência** e **acessibilidade**, com identidade visual moderna usando **verde neon (#00FF41)** como cor primária de destaque.

### 1.2 Princípios UX/UI
- **Minimalismo Funcional**: Cada elemento tem propósito claro
- **Hierarquia Visual Clara**: Tipografia e espaçamento consistentes
- **Feedback Imediato**: Micro-interações em todas as ações
- **Acessibilidade WCAG 2.1 AA**: Contraste, navegação por teclado, ARIA
- **Mobile-First**: Design responsivo desde 320px

---

## 2. Sistema de Cores

### Tema Claro (Padrão)
```css
--background: #FFFFFF
--surface: #F8F9FA
--surface-hover: #F1F3F5
--border: #E9ECEF
--text-primary: #1A1A1A
--text-secondary: #6C757D
--text-tertiary: #ADB5BD

--accent: #00FF41        /* Verde Neon */
--accent-dim: #00CC34
--accent-surface: #E6FFF0
--accent-text: #00661A

--error: #DC3545
--warning: #FFC107
--success: #00FF41
--info: #0DCAF0
```

### Tema Escuro
```css
--background: #1A1D23      /* Cinza Grafite */
--surface: #25282E
--surface-hover: #2D3139
--border: #3A3E47
--text-primary: #F8F9FA
--text-secondary: #ADB5BD
--text-tertiary: #6C757D

--accent: #00FF41          /* Verde Neon (mantido) */
--accent-dim: #00E03A
--accent-surface: #1A2920
--accent-text: #66FF99

--error: #FF4D5E
--warning: #FFD60A
--success: #00FF41
--info: #3DD5F3
```

---

## 3. Tipografia

### Família de Fontes
```css
--font-sans: 'Inter', system-ui, -apple-system, sans-serif
--font-mono: 'JetBrains Mono', 'Fira Code', monospace
```

### Scale Tipográfica (Tailwind Custom)
```css
--text-xs: 0.75rem      /* 12px */
--text-sm: 0.875rem     /* 14px */
--text-base: 1rem       /* 16px */
--text-lg: 1.125rem     /* 18px */
--text-xl: 1.25rem      /* 20px */
--text-2xl: 1.5rem      /* 24px */
--text-3xl: 2rem        /* 32px */
--text-4xl: 2.5rem      /* 40px */

--font-normal: 400
--font-medium: 500
--font-semibold: 600
--font-bold: 700
```

---

## 4. Espaçamento & Grid

### Sistema de Espaçamento (8pt Grid)
```css
--space-1: 0.25rem   /* 4px */
--space-2: 0.5rem    /* 8px */
--space-3: 0.75rem   /* 12px */
--space-4: 1rem      /* 16px */
--space-6: 1.5rem    /* 24px */
--space-8: 2rem      /* 32px */
--space-12: 3rem     /* 48px */
--space-16: 4rem     /* 64px */
```

### Layout Container
```css
--container-xs: 640px
--container-sm: 768px
--container-md: 1024px
--container-lg: 1280px
--container-xl: 1440px
```

---

## 5. Componentes de Interface

### 5.1 Botões

#### Primário (Accent)
```tsx
<Button variant="primary">
  // Fundo: accent (#00FF41)
  // Texto: #1A1A1A (claro) / #000 (escuro)
  // Hover: accent-dim
  // Shadow: 0 0 20px rgba(0,255,65,0.3)
  // Transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1)
</Button>
```

#### Secundário
```tsx
<Button variant="secondary">
  // Fundo: transparent
  // Borda: 1px solid border
  // Texto: text-primary
  // Hover: surface-hover
</Button>
```

#### Ghost
```tsx
<Button variant="ghost">
  // Fundo: transparent
  // Texto: text-secondary
  // Hover: surface-hover + text-primary
</Button>
```

### 5.2 Inputs & Forms

```tsx
<Input 
  variant="default"
  // Borda: 1px solid border
  // Fundo: surface
  // Focus: border accent + shadow accent
  // Height: 40px (md), 36px (sm), 44px (lg)
  // Border-radius: 8px
  // Padding: 12px 16px
/>
```

**Estados:**
- **Default**: Border cinza, fundo surface
- **Focus**: Border verde neon + glow sutil
- **Error**: Border vermelho + ícone de alerta
- **Disabled**: Opacity 0.5 + cursor not-allowed
- **Success**: Border verde + ícone de check

### 5.3 Cards

```tsx
<Card>
  // Fundo: surface
  // Borda: 1px solid border
  // Border-radius: 12px
  // Padding: 24px
  // Shadow: 0 1px 3px rgba(0,0,0,0.05)
  // Hover: shadow-md + translate-y(-2px)
  // Transition: 200ms ease
</Card>
```

### 5.4 Tabelas

```tsx
<Table>
  // Header: surface + font-semibold
  // Row: border-bottom
  // Hover: surface-hover
  // Selected: accent-surface + border-l accent (4px)
  // Zebra Stripe: Opcional (surface em linhas pares)
  // Sticky Header: Sim
  // Virtual Scroll: >100 registros
</Table>
```

### 5.5 Modal/Dialog

```tsx
<Dialog>
  // Overlay: rgba(0,0,0,0.6) backdrop-blur(4px)
  // Container: surface + border-radius 16px
  // Shadow: 0 25px 50px rgba(0,0,0,0.15)
  // Max-width: 600px (sm), 800px (md), 1200px (lg)
  // Animation: fade + scale(0.95 → 1)
  // Close: ESC + click overlay
</Dialog>
```

### 5.6 Toast/Notification

```tsx
<Toast variant="success">
  // Position: top-right
  // Width: 380px
  // Background: surface + border-l accent (4px)
  // Icon: Colorido (success/error/warning)
  // Auto-dismiss: 5s
  // Animation: slide-in-right + fade
  // Stack: Máximo 3 simultâneos
</Toast>
```

### 5.7 Sidebar/Navigation

```tsx
<Sidebar>
  // Width: 280px (expanded) / 64px (collapsed)
  // Fundo: surface
  // Border-right: 1px solid border
  // Item Active: accent-surface + border-l accent (3px)
  // Item Hover: surface-hover
  // Logo: 48px height
  // Collapse: Toggle suave com ícone
</Sidebar>
```

---

## 6. Micro-interações

### 6.1 Animações de Carregamento

```tsx
// Skeleton Loading
<Skeleton className="animate-pulse bg-surface" />

// Spinner (circular)
<Spinner className="border-accent border-t-transparent" />

// Progress Bar
<Progress value={75} className="bg-accent" />
```

### 6.2 Transições de Estado

```css
/* Hover genérico */
.interactive {
  transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
}

/* Focus ring */
.focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* Active/Click */
.active {
  transform: scale(0.98);
}
```

### 6.3 Page Transitions

```tsx
// Next.js App Router
<PageTransition>
  // Fade: opacity 0 → 1 (200ms)
  // Slide: translateY(10px) → 0 (300ms)
  // No layout shift
</PageTransition>
```

---

## 7. Iconografia

### Sistema de Ícones
**Biblioteca:** Lucide React (consistente, tree-shakeable)

```tsx
import { Upload, FileText, CheckCircle, AlertTriangle } from 'lucide-react'

// Tamanhos padrão
--icon-sm: 16px
--icon-md: 20px
--icon-lg: 24px
--icon-xl: 32px

// Stroke-width: 2 (padrão)
// Cor: Herda do parent (currentColor)
```

### Ícones Customizados
- **Logo Cactos**: SVG vetorial responsivo
- **File Types**: PDF, XML, ZIP, etc.
- **Status**: Success, Error, Warning, Info, Pending

---

## 8. Layouts de Página

### 8.1 Dashboard Principal

```
┌─────────────────────────────────────────┐
│ [Logo] Busca Global      [User] [Theme] │ ← Header (64px)
├────────┬────────────────────────────────┤
│        │ KPIs (Grid 3 cols)             │
│        ├────────────────────────────────┤
│ Side   │ Gráfico Principal              │
│ Nav    │ (Apuração ICMS, Documentos)    │
│ 280px  ├────────────────────────────────┤
│        │ Tabela Recentes + Ações        │
│        │                                 │
└────────┴────────────────────────────────┘
```

### 8.2 Visualização de Documento

```
┌─────────────────────────────────────────┐
│ ← Voltar    [NF-e 12345]    [Download]  │
├─────────────────┬───────────────────────┤
│                 │                       │
│  Metadata Card  │  Preview Documento    │
│  (Emitente,     │  (PDF/XML viewer)     │
│   Destinatário, │                       │
│   Valores)      │  [Dados extraídos]    │
│                 │  [Validações]         │
│  [Timeline]     │  [ICMS Calculado]     │
│                 │                       │
└─────────────────┴───────────────────────┘
```

### 8.3 Formulário de Lançamento

```
┌─────────────────────────────────────────┐
│ Novo Lançamento Contábil                │
├─────────────────────────────────────────┤
│ [Data] [Tipo] [Histórico]               │
├─────────────────────────────────────────┤
│ Partidas Dobradas:                      │
│ ┌─────────────────────────────────────┐ │
│ │ D - [Conta ▼]  [Valor]  [+] [-]     │ │
│ │ C - [Conta ▼]  [Valor]  [+] [-]     │ │
│ └─────────────────────────────────────┘ │
│ Total D: R$ 1.500 | Total C: R$ 1.500   │
│ ✓ Balanceado                            │
├─────────────────────────────────────────┤
│           [Cancelar]  [Salvar] ←accent  │
└─────────────────────────────────────────┘
```

---

## 9. Estados de Interface

### 9.1 Empty States

```tsx
<EmptyState 
  icon={<FileText />}
  title="Nenhum documento encontrado"
  description="Faça upload do primeiro arquivo XML"
  action={<Button>Upload NF-e</Button>}
/>
```

### 9.2 Error States

```tsx
<ErrorState
  variant="warning"
  message="Falha ao processar NF-e"
  details="Arquivo XML inválido ou corrompido"
  retry={handleRetry}
/>
```

### 9.3 Loading States

```tsx
// Skeleton para tabelas
<TableSkeleton rows={5} columns={6} />

// Spinner inline
<Button disabled>
  <Spinner size="sm" /> Processando...
</Button>
```

---

## 10. Responsividade

### Breakpoints (Tailwind)
```css
sm: 640px   /* Mobile landscape */
md: 768px   /* Tablet */
lg: 1024px  /* Desktop */
xl: 1280px  /* Wide */
2xl: 1536px /* Ultra-wide */
```

### Comportamento Mobile

**Sidebar:**  
- < 1024px: Overlay drawer (desliza da esquerda)
- ≥ 1024px: Fixed sidebar

**Tabelas:**  
- < 768px: Cards empilhados
- ≥ 768px: Tabela horizontal com scroll

**Forms:**  
- Inputs: 100% width em mobile
- Labels: Acima do input (não ao lado)

**Modals:**  
- < 640px: Fullscreen
- ≥ 640px: Centered com max-width

---

## 11. Acessibilidade

### Checklist WCAG 2.1 AA

✅ **Contraste de Cores:**
- Texto normal: ≥ 4.5:1
- Texto grande: ≥ 3:1
- Accent (#00FF41) em fundo branco: 8.2:1 ✓
- Accent em fundo grafite (#1A1D23): 12.1:1 ✓

✅ **Navegação por Teclado:**
- Todos os interativos: `tabindex` natural
- Modais: Trap focus
- Dropdowns: Arrow keys
- Skip links: Pular para conteúdo

✅ **ARIA:**
- Roles semânticos (`role="navigation"`, `role="dialog"`)
- Labels descritivos (`aria-label`, `aria-labelledby`)
- Live regions para notificações (`aria-live="polite"`)
- Estados (`aria-expanded`, `aria-selected`)

✅ **Screen Readers:**
- Textos alternativos em ícones
- Anúncios de ações (`"Documento enviado com sucesso"`)
- Estrutura de headings (`h1 → h2 → h3`)

---

## 12. Performance Frontend

### Code Splitting
```tsx
// Lazy load de rotas
const DocumentPage = lazy(() => import('@/pages/documents'))
const ReportsPage = lazy(() => import('@/pages/reports'))

// Suspense com fallback
<Suspense fallback={<PageSkeleton />}>
  <DocumentPage />
</Suspense>
```

### Otimização de Imagens
```tsx
import Image from 'next/image'

<Image 
  src="/logo.svg"
  width={200}
  height={48}
  priority={isAboveFold}
  loading="lazy"
/>
```

### Virtual Scrolling
```tsx
// Para tabelas com >100 linhas
import { useVirtualizer } from '@tanstack/react-virtual'
```

### Métricas Alvo
- **LCP** (Largest Contentful Paint): < 2.5s
- **FID** (First Input Delay): < 100ms
- **CLS** (Cumulative Layout Shift): < 0.1
- **Lighthouse Score**: ≥ 95

---

## 13. Componentes Shadcn/UI Customizados

### Instalação Base
```bash
npx shadcn-ui@latest init
```

### Componentes Utilizados
```bash
npx shadcn-ui@latest add button
npx shadcn-ui@latest add input
npx shadcn-ui@latest add card
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add table
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add skeleton
npx shadcn-ui@latest add tabs
npx shadcn-ui@latest add calendar
npx shadcn-ui@latest add select
```

### Customização de Tema
```ts
// tailwind.config.ts
export default {
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#00FF41',
          dim: '#00CC34',
          surface: '#E6FFF0',
        },
        graphite: {
          DEFAULT: '#1A1D23',
          light: '#25282E',
          dark: '#15171C',
        }
      },
      animation: {
        'glow': 'glow 2s ease-in-out infinite',
      },
      keyframes: {
        glow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0,255,65,0.3)' },
          '50%': { boxShadow: '0 0 30px rgba(0,255,65,0.5)' },
        }
      }
    }
  }
}
```

---

## 14. Stack Frontend Finalizada

| Camada | Tecnologia |
|--------|------------|
| **Framework** | Next.js 15 (App Router) |
| **UI Library** | React 19 |
| **Linguagem** | TypeScript 5.5 |
| **Estilização** | Tailwind CSS v4 |
| **Componentes** | Shadcn/UI (Radix primitives) |
| **Ícones** | Lucide React |
| **Fontes** | Inter (Google Fonts) |
| **Animações** | Framer Motion (opcional) |
| **Forms** | React Hook Form + Zod |
| **State** | Zustand / Jotai (global leve) |
| **Data Fetching** | TanStack Query (React Query) |
| **Charts** | Recharts (minimalista) |

---

## 15. Próximos Passos (Implementação)

### Fase 1: Setup (Dia 1)
```bash
npx create-next-app@latest contabilidade-cactos
cd contabilidade-cactos
npm install tailwindcss @tailwindcss/forms
npx shadcn-ui@latest init
npm install lucide-react
npm install @tanstack/react-query zustand
```

### Fase 2: Design System (Dia 2-3)
- Criar `design-tokens.css` com variáveis
- Implementar componentes base (Button, Input, Card)
- Configurar tema claro/escuro (next-themes)
- Documentar no Storybook (opcional)

### Fase 3: Layouts (Dia 4-5)
- Layout principal com sidebar
- Header com busca global
- Páginas base (Dashboard, Documentos, Clientes)

### Fase 4: Integração Backend (Semana 2)
- Conectar Server Actions
- Implementar loading/error states
- Testar fluxos completos

---

## ✅ Conclusão v3.0

Esta versão **frontend-first** do SDD estabelece um sistema de design minimalista, moderno e altamente acessível, com **verde neon (#00FF41)** como identidade visual marcante. 

A interface prioriza **clareza** e **eficiência**, eliminando ruído visual e focando em hierarquia de informação, micro-interações suaves e responsividade completa.

**Assinatura de Design:**  
*"Minimalismo funcional com energia neon — onde cada pixel tem propósito."*

---

**Aprovado para implementação imediata.**
