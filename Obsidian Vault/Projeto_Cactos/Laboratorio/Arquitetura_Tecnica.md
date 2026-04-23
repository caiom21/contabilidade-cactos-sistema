# Arquitetura Técnica (v6.0)

Detalhamento dos padrões de projeto e engenharia de dados aplicados ao sistema.

## ⚙️ Motor de Parsing XML (Strategy Pattern)
Para suportar múltiplos layouts de documentos fiscais (NF-e, NFS-e) sem acoplamento, utilizamos o padrão `Strategy`.

### Componentes:
- **`FiscalParserFactory`**: Detecta o layout do XML e delega a extração para a estratégia correta.
- **`IFiscalParserStrategy`**: Interface que define o contrato (`canParse` e `parse`).
- **Estratégias atuais**: 
    - `NFeV4Strategy`: Para Notas Fiscais Eletrônicas modelo 55 v4.0.
    - `NFSeAbrasfStrategy`: Para Notas Fiscais de Serviço (Padrão ABRASF).

```mermaid
classDiagram
    class FiscalParserFactory {
        +parse(xml): FiscalDocumentData
    }
    class IFiscalParserStrategy {
        <<interface>>
        +canParse(xml, json): boolean
        +parse(json): FiscalDocumentData
    }
    FiscalParserFactory --> IFiscalParserStrategy
    IFiscalParserStrategy <|.. NFeV4Strategy
    IFiscalParserStrategy <|.. NFSeAbrasfStrategy
```

## 💰 Precisão Financeira (Cents Pattern)
Para evitar erros de arredondamento inerentes ao tipo `Float` em cálculos fiscais, o sistema utiliza o padrão de **Centavos Inteiros**.

- **Armazenamento**: `BigInt` (ou `DECIMAL(15,2)` no Postgres mapeado para BigInt).
- **Cálculo**: Biblioteca `decimal.js` para operações intermediárias e conversão final para BigInt.
- **Exemplo**: R$ 10,50 é processado como `1050n`.

```typescript
// Padrão de conversão em src/lib/utils/money.ts
export function toCents(value: number): bigint {
  return BigInt(new Decimal(value).mul(100).round().toFixed(0));
}
```

## 🛡️ Validação Global (UUID Shield)
Todas as rotas dinâmicas e endpoints de API possuem uma camada de blindagem que valida se os parâmetros (ID) seguem o formato UUID v4 antes de atingirem o banco de dados.
- **Objetivo**: Evitar crashes fatais do Prisma ao tentar realizar `findUnique` com strings mal-formadas.

---
*Assinado por: Antigravity AI*
