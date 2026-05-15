# Implementation Plan: Phase 2.9 — UI Standardization & Client Onboarding Reform

## Goal
Standardize the Client Management and Onboarding flows with the "Premium Cactos" design system established in the Demand modules.

## Proposed Changes

### [UI Components]

#### [MODIFY] [OnboardingWizard.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/onboarding/OnboardingWizard.tsx)
- Refactor the stepper to use the mono/uppercase style.
- Apply glassmorphism to the main container.
- Standardize buttons and inputs to use `bg-accent` and `rounded-xl`.
- Update the Dropzone area for a more professional look.

#### [NEW] [ClientRow.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/clients/ClientRow.tsx)
- Extract the row logic from `ClientList` into a memoized component (similar to `DemandRow`).

#### [MODIFY] [ClientList.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/clients/ClientList.tsx)
- Refactor to match the high-density table layout of `DemandList`.
- Implement `memo` for performance.

#### [MODIFY] [ClientesPage.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/app/(auth)/clientes/page.tsx)
- Standardize the search bar and action buttons.
- Update the Onboarding dialog to use the new premium styling.

## Verification Plan

### Automated Checks
- `npm run build` to ensure no regression in types.

### Manual Verification
- Visual inspection of the "Clientes" page.
- Step-by-step test of the Onboarding Wizard to ensure no logic was broken during styling.
