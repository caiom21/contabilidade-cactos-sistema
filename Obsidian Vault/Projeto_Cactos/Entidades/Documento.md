---
tipo: schema
modulo: calculo
tecnologia: Prisma, PostgreSQL, TypeScript
tags: [BigInt, Fiscal, NFe, Schema]
---
# [[Documento_Fiscal]]

## Objetivo
Representar e unificar dados de diferentes layouts de documentos fiscais (NF-e, NFS-e) e garantir precisão nos cálculos.

## Mecânica Técnica

- **Entradas:**
  - `accessKey` (String): Chave NFe ou Cód Verificação NFSe.
  - `docNumber`, `dhEmi` (String): Controle numérico e temporal.
  - `type` (Enum): `NFe`, `NFSe`, `CTe`.
  - `emitente`, `destinatario` (Object): Metadados de participantes.
- **Lógica/Matemática:**
  - De acordo com o Standard v6.0, toda modelagem de montantes adota a conversão para **centavos e uso estrito de `BigInt`** no motor.
  - Campos de cálculo armazenados como BigInt: `totalValue`, `vIcms`, `vIss`, `vIpi`, `bcIcms`.
  - Os itens de documento (`FiscalItem`) herdam as mesmas conversões matemáticas (`unitPrice` e `totalValue` em centavos).
- **Segurança:**
  - Sem persistência de certificados na entidade; dados fiscais isolados pela restrição multi-tenant.
- **Aplicações:**
  - Usado de forma central pelo pipeline de ingestão (`SefazCaptureService`) e pelo motor de tributos (`CactosTaxEngine`).

## Relacionamentos
- **Regra:** [[ADR003_Motor_Parsing_XML_v6]]
- **Dependência Técnica:** [[CactosTaxEngine]]
- **Schema:** [[Prisma_Document]]
