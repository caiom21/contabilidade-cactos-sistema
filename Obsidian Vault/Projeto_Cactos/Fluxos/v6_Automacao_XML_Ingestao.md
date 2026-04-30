# SDD v6.0 — Automação de Ingestão & Extração de Metadados

Foco na automação fiscal e redução de trabalho manual do contador através do parsing inteligente de documentos XML (NFe).

## 🚀 Fluxo de Ingestão XML
1. **Upload**: Multipart para bucket de quarentena.
2. **Scan**: Verificação de integridade e segurança.
3. **Extração (Parser)**:
   - Uso de `fast-xml-parser v4`.
   - Extração de valores monetários normalizados (Centavos/BigInt).
   - Validação de CNPJ contra o Tenant (`client_portfolio`).
4. **Auto-Draft**:
   - Geração automática de `calculation_sheets` caso o CFOP/NCM indique operação tributável.
   - Cruzamento com `tax_rule_versions` e acionamento do motor de cálculo (Ver: [[v7_Motor_Calculo_Tributario]]).

## 🛠️ Implementação Técnica (Strategy Pattern)

O motor de parsing utiliza o padrão de projeto **Strategy** para suportar múltiplos padrões de XML (NFe v4.0, NFSe ABRASF, etc) de forma extensível.

### Componentes Principais
1. **`xmlParser.ts`**: Orquestrador que detecta o tipo de documento e delega para a estratégia correta.
2. **`XmlStrategy` (Interface)**: Define o contrato para extração de metadados, emitentes e financeiros.
3. **`NFeV4Strategy`**: Implementação específica para Notas Fiscais Eletrônicas nacionais.

### Exemplo de Lógica de Extração
```typescript
// Localização: src/lib/parser/strategies/nfe-v4.ts
parse(content: string): XmlParsedData {
  const raw = parser.parse(content);
  return {
    accessKey: raw.nfeProc.protNFe.infProt.chNFe,
    financials: {
      totalValue: parseToCents(raw.nfeProc.NFe.infNFe.total.ICMSTot.vNF),
      icmsValue: parseToCents(raw.nfeProc.NFe.infNFe.total.ICMSTot.vICMS),
    }
  };
}
```

### 🔐 Fiscal Lock Mechanism
Garante que o XML pertence ao cliente selecionado antes da persistência:
```typescript
if (xmlEmitCnpj !== clientCnpj && xmlDestCnpj !== clientCnpj) {
  throw new Error("Fiscal Compliance: CNPJ mismatch");
}
```

---
*Referência: SDD_Contabilidade_Cactos_v6.docx*
