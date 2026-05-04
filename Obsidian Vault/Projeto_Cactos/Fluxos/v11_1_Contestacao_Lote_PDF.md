---
title: Fluxo de Contestação Técnica em Lote
version: 11.1
status: implemented
tags: [fluxo, fiscal, batch, pdf]
---

# Fluxo de Contestação Técnica em Lote (v11.1)

Este fluxo permite ao contador consolidar múltiplas divergências de ICMS identificadas pelo **CactosTaxEngine** em um único arquivo PDF assinado, pronto para ser protocolado no SEFAZ/PE.

## 🔄 Diagrama de Sequência

1. **Dashboard**: Usuário visualiza rascunhos em `/contestacoes`.
2. **Seleção**: Usuário seleciona os rascunhos ou filtra por cliente.
3. **Trigger**: Clique em "Gerar PDF em Lote".
4. **API (`/api/contestation/batch-pdf`)**:
   - Valida autenticação (RBAC: `READ/DOCUMENT`).
   - Verifica posse do `clientId` pelo usuário logado.
   - Busca `ContestationDraft` filtrando por `status='draft'`.
   - Instancia `ContestationPdfComposer`.
   - Retorna o `Uint8Array` como `application/pdf`.
5. **Browser**: Inicia download automático do arquivo nomeado `contestacao-lote-AAAA-MM-DD.pdf`.

## 🛠 Resolvendo Conflitos de Build (Next.js 15+)

Durante a implementação, foi identificado e corrigido um problema de tipagem no wrapper `withAuth` relacionado à nova assinatura de `params` no Next.js 15.

### Evolução do `withAuth`
Para suportar o build de produção no Netlify (Turbopack), o wrapper foi refatorado para ser genérico:

```typescript
// src/lib/auth/withAuth.ts
export function withAuth<T = Record<string, string | string[]>>(
  action: Action,
  resource: Resource,
  handler: RouteHandler<T>
) {
  return auth(async (req, ctx) => {
    // ... logic ...
    return handler(req as NextRequest, ctx as unknown as { params: Promise<T> }, session);
  });
}
```

## 📊 Auditoria e Rastreabilidade

Cada geração de PDF em lote é registrada na tabela `audit_logs` com os seguintes metadados:
- **Evento**: `BATCH_CONTESTATION_PDF`
- **Detalhes**:
  - `client_id`: UUID do cliente
  - `draft_count`: Qtd de notas incluídas
  - `total_divergence_centavos`: Valor total recuperável em BigInt (stringified para JSON).

## 🧪 Cobertura de Testes

- **Unitários (Jest)**: Validam a integridade do compositor de PDF e a lógica de segurança da API.
- **E2E (Cypress)**: Valida o fluxo desde a interface até o recebimento do arquivo pelo navegador.
