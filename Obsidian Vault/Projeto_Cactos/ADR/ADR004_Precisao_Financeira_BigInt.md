# ADR004: Precisão Financeira em Escala (Cents + BigInt)

**Status**: Aceito (v6.0)

## Contexto
Cálculos tributários (ICMS, IPI, PIS/COFINS) exigem precisão absoluta. O uso de tipos `Float` ou `Decimal` padrão em JavaScript/TypeScript pode causar erros de arredondamento IEEE 754 (ex: `0.1 + 0.2 !== 0.3`).

## Decisão
Implementamos a padronização de todos os valores financeiros do sistema para **Centavos Inteiros** utilizando o tipo `BigInt`.

1. **Armazenamento**: Todos os campos de valor no PostgreSQL usam `BigInt`.
2. **Cálculos**: Realizados puramente com inteiros. Multiplicações por percentuais usam **Basis Points** (1% = 100 bps).
3. **Serialização**: Customização do `JSON.stringify` para converter BigInt em `string` automaticamente.

## Consequências
- **Positivas**:
    - Eliminação de erros de arredondamento em cascata.
    - Performance superior em operações aritméticas.
    - Consistência total entre Database e API.
- **Negativas**:
    - Necessidade de conversão constante para exibição (dividir por 100).
    - Complexidade adicional ao lidar com bibliotecas de terceiros que esperam `number`.

## Exemplos de Código
```typescript
// src/lib/utils/money.ts
export function toCents(value: number): bigint {
  return BigInt(Math.round(value * 100));
}

// Cálculo de Alíquota (ex: 18% de R$ 100,00)
const valor = 10000n; // R$ 100,00
const aliqBps = 1800n; // 18.00%
const resultado = (valor * aliqBps) / 10000n; // 1800n -> R$ 18,00
```
