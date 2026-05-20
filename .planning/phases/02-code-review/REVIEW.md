---
phase: 02-code-review
reviewed: 2025-05-22T14:30:00Z
depth: standard
files_reviewed: 11
files_reviewed_list:
  - src/app/(auth)/carteiras/[id]/page.tsx
  - src/app/(auth)/documentos/calculos/page.tsx
  - src/app/api/sync-config/route.ts
  - src/components/calculations/CalculationSheet.tsx
  - src/components/clients/ClientForm.tsx
  - src/components/clients/NcmRulesManager.tsx
  - src/components/demands/CreateDemandModal.tsx
  - src/components/documents/DocumentsHeader.tsx
  - src/components/documents/ManualEntryForm.tsx
  - src/components/documents/UploadModal.tsx
  - src/components/users/UserForm.tsx
findings:
  critical: 2
  warning: 2
  info: 1
  total: 5
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2025-05-22T14:30:00Z
**Depth:** standard
**Files Reviewed:** 11
**Status:** issues_found

## Summary

A revisão identificou um erro crítico de implementação na interface de usuário (UI) que causa o travamento total da aplicação ("tela branca") ao selecionar itens em menus suspensos (Select). Esse comportamento foi introduzido em uma refatoração recente que aplicou um padrão de render prop incorreto no componente `SelectValue`. Além disso, foi detectada uma vulnerabilidade de segurança do tipo BOLA (Broken Object Level Authorization) em uma rota de API de relatórios, permitindo acesso cross-tenant por administradores.

## Critical Issues

### CR-01: UI Crash em Componentes de Seleção (White Screen of Death)

**File:** `src/components/clients/ClientForm.tsx`, `src/components/demands/CreateDemandModal.tsx`, `src/components/calculations/CalculationSheet.tsx`, `src/app/(auth)/documentos/calculos/page.tsx`, e outros.
**Issue:** A refatoração recente introduziu o uso de uma função como filho do componente `SelectValue`. No entanto, o componente subjacente (`@base-ui/react/select`) passa o **valor selecionado** (uma string) diretamente para essa função, e não um objeto. O código tenta acessar `option.value`, que resulta em `undefined`, fazendo com que a função retorne `undefined`. Em muitas versões do React/Base UI, passar uma função ou retornar `undefined` de forma inadequada em um componente que espera um `ReactNode` pode causar o travamento total da renderização se não houver um Error Boundary.
**Fix:**
Remova a função de renderização e use o comportamento padrão do `SelectValue`, que já renderiza automaticamente o conteúdo do `SelectItem` selecionado.

```tsx
// Exemplo de correção no ClientForm.tsx
<SelectValue placeholder="Selecionar contador" />
// Remova todo o bloco {(option) => { ... }}
```

### CR-02: Vulnerabilidade BOLA em Relatórios de Conferência

**File:** `src/app/api/reports/conference/[reportId]/route.ts:38`
**Issue:** A validação de permissão permite que qualquer usuário com role `ADMIN` ou `MASTER` visualize qualquer relatório, independentemente do `tenantId`. Isso permite que um administrador de uma empresa acesse relatórios de outra empresa (cross-tenant data leakage) se possuir o ID do relatório.
**Fix:**
Adicione uma verificação obrigatória de `tenantId` para garantir que administradores só vejam dados de seu próprio tenant.

```typescript
// No arquivo src/app/api/reports/conference/[reportId]/route.ts
const isOwner = report.userId === session.user.id;
const isTenantAdmin = (session.user.role === "ADMIN" || session.user.role === "MASTER") 
                      && report.tenantId === session.user.tenantId;

if (!isOwner && !isTenantAdmin) {
  return NextResponse.json(
    { error: "Acesso negado. Este recurso pertence a outro tenant." },
    { status: 403 }
  );
}
```

## Warnings

### WR-01: Lógica Redundante e Incorreta nos Selects

**File:** Múltiplos arquivos (refatoração `SelectValue`)
**Issue:** Além de causar o crash mencionado no CR-01, a lógica dentro das funções de renderização é redundante. O componente `SelectValue` por padrão exibe o conteúdo (children) do `SelectItem` correspondente ao valor selecionado. Ao tentar buscar o nome no array novamente (ex: `users.find(...)`), o código adiciona complexidade desnecessária e processamento extra em cada renderização, além de estar usando a propriedade `.value` em uma string, o que nunca funcionará.
**Fix:** Remova as funções de render prop e utilize apenas a prop `placeholder` no `SelectValue`. Garanta que o `SelectItem` contenha o label desejado.

### WR-02: Ausência de Error Boundary

**File:** Global (`src/app/layout.tsx` ou similar)
**Issue:** A aplicação não possui um componente de `ErrorBoundary`. Isso faz com que qualquer erro de runtime durante a renderização (como o erro dos Selects) derrube a aplicação inteira, resultando em uma tela branca sem feedback para o usuário.
**Fix:** Implementar um `ErrorBoundary` global e, preferencialmente, envolver áreas críticas da UI para que falhas isoladas não quebrem todo o sistema.

## Info

### IN-01: Uso Excessivo de `as any` e Tipagem Frouxa

**File:** `src/app/(auth)/documentos/calculos/page.tsx:64`, `src/components/demands/CreateDemandModal.tsx:186`
**Issue:** O uso frequente de `as any` em handlers de eventos e retornos de fetch anula os benefícios do TypeScript e mascara potenciais erros de propriedade (como ocorreu no caso do `option.value`).
**Fix:** Definir interfaces claras para os retornos de API e parâmetros de componentes, evitando o escape com `any`.

---

_Reviewed: 2025-05-22T14:30:00Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
