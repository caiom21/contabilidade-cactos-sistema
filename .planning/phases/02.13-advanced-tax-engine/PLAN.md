# PLAN: Fase 2.13 — Motor de Cálculo Avançado (Pernambuco)

Implementação das fórmulas fiscais avançadas de Pernambuco (RICMS-PE), incluindo o cálculo de **Base Dupla (Gross-up)** para Antecipação Parcial e DIFAL.

## Requisitos
- [ ] Mapear `regimeTributario` e `finalidadeCompra` no input do motor.
- [ ] Implementar Gross-up para Antecipação Parcial (Regime Normal).
- [ ] Implementar fórmula consolidada de DIFAL para Simples Nacional.
- [ ] Implementar DIFAL com Base Dupla para Ativo Fixo/Uso Consumo.
- [ ] Atualizar cálculo de ICMS-ST para considerar base composta.

## Tarefas

### 1. Tipagem e Adaptadores
- [x] Atualizar `TaxEngineInput` em `src/tax-engine/types.ts`.
- [x] Refatorar `from-extra-metadata.ts` para extrair regime e finalidade.

### 2. Motor Fiscal (Pernambuco)
- [x] Implementar `calcAntecipacaoParcial` em `pernambuco-tax-engine.ts`.
- [x] Implementar `calcDifalSimples` em `pernambuco-tax-engine.ts`.
- [x] Implementar `calcDifalNormal` em `pernambuco-tax-engine.ts`.
- [x] Ajustar lógica de dispatch em `calculate`.

### 3. Validação
- [x] Criar testes unitários em `src/tax-engine/__tests__/pernambuco-advanced.test.ts`.
- [x] Validar contra a tabela de referência (Fase 4).

## Critérios de Verificação
- [x] Testes de Antecipação Parcial aprovados.
- [x] Testes de DIFAL Simples aprovados.
- [x] Testes de ICMS-ST com MVA dinâmica aprovados.
- [x] Auditoria via API retornando valores idênticos às planilhas.
