# ADR003: Motor de Parsing XML via Strategy Pattern

- **Data**: 2026-04-22 (Implementado na v6.0)
- **Status**: Aceito
- **Contexto**: Com o crescimento do sistema, surgiu a necessidade de processar múltiplos tipos de documentos (NF-e, NFS-e, CTe) e layouts municipais variados. A lógica anterior era centralizada e difícil de escalar.

## Decisão
Implementar um motor de parsing baseado no **Strategy Pattern** (Padrão Estratégia). Centralizar a detecção de layouts em uma `FiscalParserFactory` e especializar a extração em classes individuais para cada padrão.

## Razões
1. **Extensibilidade**: Adicionar suporte a novas prefeituras ou novos layouts de NF-e requer apenas uma nova classe, sem modificar o motor principal.
2. **Unificação Fiscal**: Todos os parsers retornam a interface `FiscalDocumentData`, garantindo que o restante do sistema (cálculo e auditoria) receba dados padronizados.
3. **Precisão Financeira**: O motor agora trabalha nativamente com `BigInt` (centavos), conforme definido no SDD v6.0, eliminando erros de precisão.

## Consequências
- O serviço `xmlParser` legado foi refatorado para ser um wrapper da nova `FiscalParserFactory`.
- O endpoint de extração agora é capaz de identificar e processar NF-e de produto e NFS-e (padrão ABRASF) de forma automática.
- Redução significativa de código duplicado entre as camadas de importação de documentos.
