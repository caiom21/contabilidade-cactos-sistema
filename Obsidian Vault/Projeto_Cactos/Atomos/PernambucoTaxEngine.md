---
tipo: formula
modulo: calculo
tecnologia: TypeScript
tags: [ICMS, Pernambuco, Matemática, BigInt]
---
# [[PernambucoTaxEngine]]

## Objetivo
Realizar o cálculo rigoroso do ICMS Próprio, DIFAL, Antecipação Parcial e ST para o estado de Pernambuco, prevenindo falhas de arredondamento em auditorias da Sefaz.

## Mecânica Técnica

- **Entradas:**
  - `Base`: Base de cálculo em centavos (`BigInt`).
  - `Alíquota`: Porcentagem fiscal mapeada em Basis Points (`BigInt`).
  - `ReducaoBase`: Fator multiplicador de benefício fiscal.
- **Lógica/Matemática:**
  - Utiliza aritmética estrita de **BigInt** (resolução em centavos).
  - Multiplicadores percentuais são modelados com divisor `10000n` (Basis Points).
  - **Fórmula ICMS Próprio:** `(Base * Alíquota) / 10000n`.
  - **Fórmula Antecipação:** `(Base * (Aliq_Interna - Aliq_Interestadual)) / 10000n`.
  - **Variável Crítica:** `MODAL_PE = 2050n` (Alíquota base do estado de 20,50% vigente em 2026).
- **Segurança:**
  - N/A.
- **Aplicações:**
  - Módulo core (`CactosTaxEngine`) chamado via pipeline assim que o XML da SEFAZ é persistido ou quando um recálculo é trigado pelo Dashboard de Auditoria (`BatchAuditService`).

## Relacionamentos
- **Regra Legal:** [[RICMS_PE_Decreto_44650_2017]]
- **Dependência Técnica:** [[ParseNFeXML]]
- **Schema:** [[Prisma_TaxRule]]
