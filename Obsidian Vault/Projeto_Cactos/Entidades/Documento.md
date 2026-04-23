# Entidade: Documento Fiscal (v6.0)

A entidade `Documento` representa um registro fiscal processado pelo sistema, unificando dados de diferentes layouts (NF-e, NFS-e).

## Estrutura de Metadados (FiscalDocumentData)

O sistema utiliza uma interface unificada para todos os tipos de documentos processados pelo motor de parsing.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `accessKey` | String | Chave de acesso única (Chave NFe ou Cód. Verificação NFSe). |
| `docNumber` | String | Número da nota fiscal. |
| `dhEmi` | String | Data e hora de emissão. |
| `type` | Enum | Tipo do documento (`NFe`, `NFSe`, `CTe`). |
| `emitente` | Object | Dados processados do CNPJ/Nome do emissor. |
| `destinatario` | Object | Dados processados do CNPJ/Nome do destinatário. |

## Especificação Financeira (Calculations)

Conforme o Standard v6.0, todos os valores financeiros são armazenados e processados como **BigInt (Centavos)**.

- **totalValue**: Valor total bruto da nota.
- **vIcms**: Valor do ICMS destacado (NFe).
- **vIss**: Valor do ISS destacado (NFSe).
- **vIpi**: Valor do IPI destacado (NFe).
- **bcIcms**: Base de cálculo do ICMS.

## Itens do Documento

Cada documento contém uma lista de itens (`FiscalItem`) normalizados:
- `description`: Nome do produto ou serviço.
- `quantity`: Quantidade comercial.
- `unitPrice`: Valor unitário em centavos.
- `totalValue`: Valor total do item em centavos.
- `cfop`: Código Fiscal de Operações e Prestações (quando aplicável).

---
*Relacionado a: [[ADR003_Motor_Parsing_XML_v6]]*
