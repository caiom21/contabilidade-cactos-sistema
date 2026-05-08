# UI-SPEC: Phase 2.10 — UI Standardization & Document Management Reform

## 1. Visual Strategy: "Cactos Premium" (Document Scope)
- **Glassmorphism**: 
  - Filter Card: `bg-card/40 backdrop-blur-2xl border-white/10 shadow-2xl`.
  - Document Table: `bg-card/30 backdrop-blur-md border-border/40 shadow-black/5`.
  - Floating Toolbar: `bg-background/80 backdrop-blur-2xl border-accent/20 shadow-2xl shadow-accent/10`.
- **Typography**: 
  - Table Headers: `text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70`.
  - Data Cells (CNPJ/Codes): `font-mono text-[10px] font-black tracking-tighter`.
  - Divergence Values: High-contrast mono with specific colored backgrounds (`bg-accent/10`).
- **Color Sync**: Replace all generic emerald/green with the `accent` (Premium Emerald) variant.
- **Micro-interactions**: Enhanced hover states for table rows (`hover:bg-white/5`), subtle scale effects on interactive icons.

## 2. Component Refinement

### 2.1 Documents Header & Search
- **Search Hero**: Standardize with `h-14 rounded-2xl bg-card/40 focus:border-accent/40`.
- **Filter Card**: Use the rounded-[2.5rem] pattern.
- **Sefaz Status**: Modernize the status indicator with a pulsing halo and high-density labels.
- **Sync Button**: Premium styling with `shadow-accent/20` and `tracking-[0.2em]`.

### 2.2 Document List
- **Table Structure**: Move away from `AdaptiveTable` to a manual `Table` structure for row-level glassmorphism and spacing control.
- **Divergence Column**: Refactor into a "Finance Intelligence" cell with better iconography and contrast.
- **Batch Selection**: Improve the checkbox styling and row highlighting (`bg-accent/5` for selected).

### 2.3 Internal Mechanics (Upload & Sync)
- **Upload Progress**: Standardize the scanning animation with premium `Loader2` patterns.
- **Floating Toolbar**: Refine the "Variant A" toolbar with better spacing and high-density typography.

## 3. Design Tokens (Tailwind)
- **Backgrounds**: `bg-card/40`, `bg-white/[0.03]`.
- **Borders**: `border-white/10`, `border-border/40`.
- **Radius**: `rounded-[2rem]` for cards, `rounded-xl` for buttons/inputs.

## 4. Acceptance Criteria
- [ ] Document list is visually consistent with Client and Demand lists.
- [ ] Divergence values are easy to read and convey immediate intelligence.
- [ ] Sefaz synchronization feels like a high-end "Operational Task".
- [ ] Floating toolbar is sleek, non-intrusive, yet highly actionable.
