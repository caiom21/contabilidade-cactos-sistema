# UI-SPEC: Phase 2.9 — UI Standardization & Client Onboarding Reform

## 1. Visual Strategy: "Cactos Premium"
- **Glassmorphism**: Every card/modal must use `bg-card/30 backdrop-blur-md border-border/40`.
- **Typography**: 
  - Subheaders: `text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70`.
  - Body: `text-sm font-medium tracking-tight`.
- **Color Sync**: Use `accent` (Emerald/Green variant) for all primary actions.
- **Micro-interactions**: Subtle `transition-all duration-300` and `group-hover` effects.

## 2. Component Refinement

### 2.1 Onboarding Wizard (A1-First)
- **Stepper**: Move from simple circles to a high-density, mono-styled indicator.
- **Dropzone**: Improve with a "scanline" animation during upload.
- **Modal Style**: Use the same glassmorphism found in `DemandDetailsModal`.
- **Password Input**: Standardize with the premium rounded-xl inputs.

### 2.2 Client List
- **Table Layout**: High-density table identical to `DemandList`.
- **Badge System**: Synchronize status colors with `demand-utils` patterns.
- **Search Bar**: Use the same `h-11 rounded-xl bg-card/40` search pattern.

### 2.3 Internal Mechanics
- **Loading States**: Standardize on the `Loader2` spin with "Carregando..." text in `SectionHeader` style.
- **Toast Notifications**: Ensure consistent usage of `sonner` with high-contrast styling.

## 3. Design Tokens (Tailwind)
- **Backgrounds**: `bg-card/40`, `bg-white/[0.03]`.
- **Borders**: `border-white/10`, `border-border/40`.
- **Radius**: `rounded-2xl` for main cards, `rounded-xl` for inputs/buttons.

## 4. Acceptance Criteria
- [ ] Onboarding Wizard feels like a premium "Mission Control" center.
- [ ] Client list is visualy indistinguishable in density from the Demand list.
- [ ] No more generic green buttons; use the themed `bg-accent` with dark text.
- [ ] Animations are smooth (300ms) and consistent.
