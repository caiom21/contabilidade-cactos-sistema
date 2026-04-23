# ADR001: Migração para UUID Nativo (PostgreSQL)

- **Data**: 2026-04-18 (Implementado na v5.0)
- **Status**: Aceito
- **Contexto**: Anteriormente o sistema utilizava IDs autoincrementais ou gerados manualmentes, o que dificultava a sincronização multitenant e o isolamento de carteiras.

## Decisão
Migrar todas as chaves primárias e estrangeiras para o tipo `UUID` nativo do PostgreSQL.

## Razões
1. **Segurança**: IDs sequenciais facilitam ataques de enumeração.
2. **Escalablidade**: Facilita merge de bases de dados e sincronização offline em futuras versões.
3. **Padrão Supabase**: Otimiza a performance e integração com o sistema de RLS (Row Level Security).

## Consequências
- Necessidade de migração de dados existente (v4 -> v5).
- Atualização de todos os schemas Prisma.
- IDs de desenvolvimento agora são estáticos (ex: `00000000...`) para facilitar o seed.
