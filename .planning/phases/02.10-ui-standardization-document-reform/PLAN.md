# Implementation Plan: Phase 2.10 — UI Standardization & Document Management Reform

## Goal
Standardize the Document Management and Sefaz Synchronization flows with the "Premium Cactos" design system.

## Proposed Changes

### [UI Components]

#### [NEW] [DocumentRow.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/documents/DocumentRow.tsx)
- Create a memoized row component for the document table.
- Implement glassmorphism hover effects and high-density typography.
- Refactor the "Auditoria" column for better visual intelligence.

#### [MODIFY] [DocumentList.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/documents/DocumentList.tsx)
- Replace `AdaptiveTable` with a standard `Table` structure.
- Refactor to use the new `DocumentRow`.
- Synchronize table styles with `DemandList` and `ClientList`.

#### [MODIFY] [DocumentsHeader.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/components/documents/DocumentsHeader.tsx)
- Refactor the filter card with the `rounded-[2.5rem]` glassmorphic pattern.
- Update the Sefaz sync row with premium typography and icons.
- Standardize the search bar.

#### [MODIFY] [DocumentosPage.tsx](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/app/(auth)/documentos/page.tsx)
- Refine the Floating Selection Toolbar (Variant A) with premium styles.
- Standardize pagination buttons and main action buttons.

## Verification Plan

### Automated Checks
- `npm run build` to ensure no regression in types.

### Manual Verification
- Visual inspection of the "Documentos" page.
- Test selection mode and the floating toolbar.
- Verify Sefaz sync button and status indicators.
