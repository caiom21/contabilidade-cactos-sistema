# Plano de Fase 3.1: Lógica de Identificação Fiscal (tpNF, CFOP, Modelo)

Esta fase implementa a lógica necessária para identificar corretamente a direção da operação (Entrada vs Saída) e o modelo do documento, garantindo que o motor fiscal aplique as fórmulas corretas conforme a tabela de identificação.

## Objetivos
- Diferenciar operações de **Entrada** e **Saída** usando `tpNF` e prefixos de `CFOP`.
- Identificar o **Modelo** do documento (55, 65, 39).
- Garantir que o `PernambucoTaxEngine` respeite a direção da operação ao calcular auditorias.

## Mudanças Propostas

### 1. Tipos e Contratos
- **[MODIFY] [types.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/tax-engine/types.ts)**:
    - Adicionar `modelo?: '55' | '65' | '39' | string` ao `TaxEngineInput`.

### 2. Extração (Parser)
- **[MODIFY] [nfe-v4.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/lib/parser/strategies/nfe-v4.ts)**:
    - Extrair `mod` (Modelo) da tag `ide`.
- **[MODIFY] [nfse-national.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/lib/parser/strategies/nfse-national.ts)**:
    - Definir `modelo` como '39'.

### 3. Adaptação (Adapter)
- **[MODIFY] [from-extra-metadata.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/tax-engine/adapters/from-extra-metadata.ts)**:
    - Mapear `modelo` do `extraMetadata` para o `TaxEngineInput`.

### 4. Lógica de Cálculo (Engine)
- **[MODIFY] [pernambuco-tax-engine.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/tax-engine/pernambuco-tax-engine.ts)**:
    - Implementar utilitário `isEntrada(input)` baseado na regra:
        - `tpNF === 0` OU `CFOP` inicia com 1, 2 ou 3.
    - Implementar utilitário `isSaida(input)` baseado na regra:
        - `tpNF === 1` OU `CFOP` inicia com 5, 6 ou 7.
    - Ajustar `calculate()` para decidir se aplica cálculos de Entrada (ST/Antecipação) ou Saída.

## Verificação
- Testar documento com `tpNF: 1` e CFOP `5xxx` para garantir que cálculos de entrada sejam ignorados.
- Testar documento com `tpNF: 0` e CFOP `2xxx` para garantir que cálculos de entrada sejam aplicados.
