# Resumo da Fase 3.1: Lógica de Identificação Fiscal (tpNF, CFOP, Modelo)

## Objetivo Concluído
Implementada a lógica de identificação de direção (Entrada/Saída) e modelo do documento no motor fiscal Cactos, resolvendo a ambiguidade nos cálculos de auditoria.

## Entregas Técnicas
- **Tipos**: Adicionado campo `modelo` ao `TaxEngineInput`.
- **Parsers**: 
    - `NFeV4Strategy` agora extrai `mod` e `tpNF`.
    - `NfseNationalStrategy` define `modelo: '39'` e `tpNF: 1`.
- **Adapter**: Mapeamento de `modelo` via `extraMetadata`.
- **Motor (PE)**: Implementada lógica `isSaida` (tpNF=1 ou CFOP 5/6/7) para ignorar cálculos de Antecipação/ST em saídas.

## Resultados
- Auditoria de documentos de saída agora é precisa e não gera falsos alertas de divergência baseados em regras de entrada.
- O sistema agora reconhece formalmente o Modelo 39 (NFS-e Nacional).

## Descobertas e Bloqueios
- **Database Drift**: O ambiente local estava com colunas faltando no banco de dados (`mva_nao_ajustada`), o que causou falha no script de teste inicial. Isso reforça a necessidade de manter o `prisma db push` sincronizado em ambientes de desenvolvimento.
- **Prioridade de Direção**: Definimos que o `tpNF` do cabeçalho tem precedência sobre o prefixo do CFOP se ambos estiverem presentes e forem conflitantes, embora o parser atual trate ambos de forma complementar.
