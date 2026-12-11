---
phase: UI-Fix-SelectValue
reviewed: 2025-05-20T12:00:00Z
depth: standard
files_reviewed: 4
files_reviewed_list:
  - src/app/(auth)/carteiras/[id]/page.tsx
  - src/app/(auth)/documentos/calculos/page.tsx
  - src/components/calculations/CalculationSheet.tsx
  - src/components/demands/CreateDemandModal.tsx
findings:
  critical: 4
  warning: 0
  info: 0
  total: 4
status: issues_found
---

# Phase: UI Fix - SelectValue

**Reviewed:** 2025-05-20T12:00:00Z
**Depth:** standard
**Files Reviewed:** 4
**Status:** issues_found

## Summary

A investigação confirmou que os problemas de "tela branca" e exibição em branco em diversos componentes `Select` ocorrem porque o componente `SelectValue` do `@radix-ui/react-select` (através do nosso wrapper `src/components/ui/select.tsx`) está sendo utilizado incorretamente.

Em vez de deixar o componente gerenciar automaticamente o texto de exibição com base no `SelectItem` selecionado, os desenvolvedores estão inserindo manualmente lógica de renderização (`{array.find(...)?.label}`) como filhos do `SelectValue`. Isso causa erros de renderização e inconsistências de estado quando os dados ainda não foram carregados ou quando o componente tenta processar funções como nós.

## Critical Issues

### CR-01: Uso incorreto de renderização como filhos em SelectValue
**File:** `src/app/(auth)/carteiras/[id]/page.tsx:572`
**Issue:** Tentativa de injetar lógica de busca de cliente diretamente como filho do `SelectValue`.
**Fix:** Remova o bloco `{availableClients.find(...) || ...}` e utilize apenas `placeholder="..."` na prop. O `Select` já exibe o valor do item selecionado automaticamente.

### CR-02: Lógica redundante e potencialmente quebrada no componente de cálculos
**File:** `src/components/calculations/CalculationSheet.tsx:126,147`
**Issue:** `SelectValue` contendo lógica de busca que, se o array de clientes/regras estiver vazio, causa renderização de `undefined` ou `null`, travando o componente.
**Fix:** Remova o conteúdo filho do `SelectValue` e utilize apenas a prop `placeholder`.

### CR-03: Renderização de filhos em SelectValue no CreateDemandModal
**File:** `src/components/demands/CreateDemandModal.tsx:232,248`
**Issue:** Uso de `.find` dentro do `SelectValue` para renderizar label, o que quebra o contrato do componente `@radix-ui/react-select` e pode causar crashes de UI.
**Fix:** Remova os blocos filhos e garanta que `SelectItem` possua o label correto para que o `SelectValue` possa extraí-lo automaticamente.

### CR-04: Lógica de exibição incorreta em Documentos de Cálculos
**File:** `src/app/(auth)/documentos/calculos/page.tsx:169,181,193`
**Issue:** O uso de `config.regime === "SIMPLES" ? ...` como filho de `SelectValue` ignora o estado do `Select` e força um valor estático que pode não refletir o estado real do `SelectTrigger` quando o valor é alterado.
**Fix:** Remova o conteúdo como filho de `SelectValue` e confie no gerenciamento interno do Radix Select.

---
_Reviewed: 2025-05-20T12:00:00Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
