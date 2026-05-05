---
status: investigating
trigger: a captura dos dados das notas fiscais parece nao esta acontecendo ja que os valores estao todos zerados
created: 2026-05-05T11:12:07-03:00
updated: 2026-05-05T11:12:07-03:00
---

# Debug Session: nfe-values-all-zero

## Symptoms
- **Expected**: Non-zero fiscal values (Valor XML, Valor Calculado) extracted from NFe files.
- **Actual**: All fiscal values displayed as R$ 0,00.
- **Error Messages**: None (Status is "OK").
- **Timeline**: Post Phase 2.1 mapping/BigInt fixes.
- **Reproduction**: Audit NFe XML files via the batch calculation UI.

## Current Focus
- **Hypothesis**: The `parseNFeXML` or `buildEngineInput` logic is failing to map the XML fields to the correct database columns or `extraMetadata` keys, or the BigInt conversion is incorrectly rounding everything to zero.
- **Next Action**: Inspect `parseNFeXML.ts` and `from-extra-metadata.ts` to verify the mapping of total values and ICMS. Also, check if the XML files actually contain the expected tags.

## Evidence
- (none yet)

## Eliminated Hypotheses
- (none yet)
