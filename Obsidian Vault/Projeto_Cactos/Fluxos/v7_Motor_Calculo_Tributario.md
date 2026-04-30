# CONTABILIDADE CACTOS - SDD v7.0 — Engine de Cálculo Tributário

## Contexto e Objetivo
Formalizar as fórmulas matemáticas e regras de cálculo para o ICMS Fronteira e Substituição Tributária (ST) no ambiente Node.js/TypeScript. Este motor consome os dados extraídos pela etapa de Ingestão de XML (SDD v6.0) para gerar as guias e apurações tributárias com precisão decimal estrita, garantindo a conformidade fiscal do Sistema Cactos.

## 🔗 Notas Correlacionadas
- [[v6_Automacao_XML_Ingestao]] (Extração de dados e `extra_metadata` base)
- [[ADR003_Motor_Parsing_XML_v6]] (Decisões de Arquitetura de Parsing)

---

## 1. Dicionário de Variáveis (CamelCase)
Os valores financeiros devem ser manipulados utilizando precisão absoluta. O mapeamento abaixo associa os conceitos fiscais aos identificadores utilizados no código.

| Conceito Fiscal | Variável TypeScript | Tipo | Descrição |
| --- | --- | --- | --- |
| Valor da Operação / Produto | `valorMercadoria` | `BigInt` (centavos) | Valor total dos produtos na nota de origem. |
| IPI | `valorIpi` | `BigInt` (centavos) | Valor do IPI destacado na nota (se aplicável). |
| Frete / Seguros / Despesas | `valorFreteDespesas` | `BigInt` (centavos) | Valores acessórios que compõem a base. |
| Alíquota Interestadual (Origem) | `aliquotaInterestadual` | `number` (float) | Ex: `0.04`, `0.07`, `0.12`. Alíquota aplicada pelo fornecedor. |
| Alíquota Interna (Destino) | `aliquotaInterna` | `number` (float) | Ex: `0.205`, `0.25`, `0.27`. Alíquota do produto no estado de destino. |
| MVA (Margem Valor Agregado) | `mvaAplicada` | `number` (float) | Ex: `0.30` para 30%. Pode ser original ou ajustada. |
| Fundo Combate Pobreza (FCP) | `aliquotaFcp` | `number` (float) | Ex: `0.02` (2%). Quando aplicável ao produto. |
| Base de Cálculo Original | `baseCalculoOrigem` | `BigInt` (centavos) | `valorMercadoria` + `valorFreteDespesas` + `valorIpi` (quando IPI compõe a base). |
| ICMS Destacado (Crédito) | `valorIcmsOrigem` | `BigInt` (centavos) | O valor do ICMS já recolhido no estado de origem. |

---

## 2. Especificação das Fórmulas Matemáticas

### 2.1. O "Modelo Novo" (Cálculo por Base Dupla - Gross-up)
Utilizado para apuração do DIFAL, especialmente quando o estado de destino exige a inclusão do próprio ICMS na sua base de cálculo ("cálculo por dentro").

**Passo A: Encontrar o Valor Base sem ICMS (Valor Líquido)**
$$ \text{Valor Base Sem ICMS} = \text{baseCalculoOrigem} - \text{valorIcmsOrigem} $$

**Passo B: Determinar a Nova Base de Cálculo (Gross-up)**
Para calcular a nova base (a base dupla), dividimos o Valor Líquido pela proporção da carga líquida (1 - alíquota interna).
$$ \text{novaBaseCalculo} = \frac{\text{Valor Base Sem ICMS}}{1 - \text{aliquotaInterna}} $$

**Passo C: Calcular o ICMS Devido no Destino e Subtrair o Crédito da Origem**
O valor final a recolher é a diferença entre o que seria devido ao destino e o que foi pago na origem.
$$ \text{Valor DIFAL} = (\text{novaBaseCalculo} \times \text{aliquotaInterna}) - \text{valorIcmsOrigem} $$

> **Nota:** Em operações envolvendo FCP, a alíquota interna usada no divisor pode embutir o FCP ou ele pode ser calculado separadamente conforme legislação estadual.

### 2.2. Antecipação Parcial (Produtos Normais para Comercialização/Industrialização)
Aplicado em compras interestaduais de produtos que entrarão em processo de industrialização ou revenda, mas sem Substituição Tributária. Geralmente não utiliza Base Dupla, apenas a diferença de alíquotas (dependendo da UF de destino).

$$ \text{Antecipacao Parcial} = (\text{baseCalculoOrigem} \times \text{aliquotaInterna}) - (\text{baseCalculoOrigem} \times \text{aliquotaInterestadual}) $$
*Simplificando (caso a base seja igual):*
$$ \text{Antecipacao Parcial} = \text{baseCalculoOrigem} \times (\text{aliquotaInterna} - \text{aliquotaInterestadual}) $$

### 2.3. ICMS Substituição Tributária (ST)
Quando o produto está sujeito à ST, aplica-se a MVA para estimar o valor final de venda (presumido) e recolher a cadeia inteira de forma antecipada.

**Passo A: Calcular a Base de Cálculo da ST (BC ST)**
O IPI e as despesas acessórias *sempre* compõem a base da ST.
$$ \text{bcSt} = (\text{valorMercadoria} + \text{valorIpi} + \text{valorFreteDespesas}) \times (1 + \text{mvaAplicada}) $$

**Passo B: Calcular o Valor do ICMS ST a Recolher**
Multiplica-se a BC ST pela alíquota interna e desconta-se o ICMS próprio (da operação original).
$$ \text{icmsStDevido} = (\text{bcSt} \times \text{aliquotaInterna}) - \text{valorIcmsOrigem} $$

### 2.4. Uso e Consumo / Ativo Fixo (Não Revenda)
No caso de aquisição para uso, consumo ou ativo imobilizado, a empresa não vai revender o bem. A fórmula geral aplica o DIFAL "Base Dupla" (conforme 2.1), uma vez que a operação se encerra no consumidor final (a própria empresa).

---

## 3. Tipagem, Precisão e Arredondamento Fiscal

### Uso Estrito de `BigInt` (Centavos)
Como estabelecido na SDD v6.0 e nos padrões do Sistema Cactos, todo valor financeiro deve ser convertido em centavos (integer base) no momento da ingestão e mantido como `BigInt` ou um tipo inteiro robusto durante o cálculo para evitar falhas de precisão de floating-point.

```typescript
// Exemplo de representação em Centavos
const valorMercadoriaCentavos = 100050n; // R$ 1.000,50
```

### Lidando com Múltiplas Etapas (Cálculo Decimal Intermediário)
Ao aplicar alíquotas (que são fatores decimais, ex: `0.12`), a conversão de volta para inteiro deve acontecer **somente no final de cada etapa legal**.
A regra padrão para recolhimentos fiscais federais/estaduais é o **Arredondamento Padrão ABNT / Bancário** (Round half to even), ou round() simples de 2 casas decimais da moeda fiat original.

```typescript
// Pseudocódigo do Motor Core
function calcularDifalBaseDupla(
  baseCalculoOrigem: bigint, 
  icmsOrigem: bigint, 
  aliquotaInterna: number
): bigint {
  // Convertendo temporariamente para Number/BigDecimal para aplicar a taxa
  const baseOrigemNum = Number(baseCalculoOrigem) / 100;
  const icmsOrigemNum = Number(icmsOrigem) / 100;
  
  const baseSemIcms = baseOrigemNum - icmsOrigemNum;
  const novaBase = baseSemIcms / (1 - aliquotaInterna);
  
  const valorDevidoDestino = novaBase * aliquotaInterna;
  const difalFinal = valorDevidoDestino - icmsOrigemNum;
  
  // Retornando a precisão em centavos (BigInt) com Math.round
  return BigInt(Math.round(difalFinal * 100));
}
```
*Aviso: Em produção recomenda-se o uso de bibliotecas como `decimal.js` antes do cast final para `BigInt`.*

---

## 4. Matriz de Decisão (Tabela de Cenários)

O motor de cálculo deverá instanciar a "Strategy" matemática correta baseada nestes fatores:

| Tipo Empresa Destino | Destino da Mercadoria | Classificação NCM/ST | Cenário / Regra a Aplicar | Fórmula Principal |
| :--- | :--- | :--- | :--- | :--- |
| Simples Nacional | Revenda/Indústria | Produto Normal | Antecipação Parcial | Modelo Diferença Alíquotas (2.2) |
| Simples/Normal | Uso/Consumo/Ativo | Qualquer | DIFAL Final | Modelo Base Dupla (Gross-up) (2.1) |
| Simples/Normal | Revenda/Indústria | Sujeito a ST | Substituição Tributária | Modelo com MVA + IPI (2.3) |
| Empresa Normal | Revenda/Indústria | Produto Normal | Antecipação Parcial/Integral | Modelo Diferença Alíquotas (2.2) |

---

## 5. Integração com v6.0 (Ingestão XML)

O pipeline de XML (SDD v6.0) gera um JSON consolidado com os `extra_metadata`. Esses metadados devem alimentar a classe Factory do motor de cálculo da seguinte maneira:

1. **CFOP (Código Fiscal de Operações):** Determina o "Destino da Mercadoria" (ex: compra para uso e consumo começa com 2.556).
2. **NCM / CEST:** Utilizado para buscar na tabela do banco de dados (Tabela de Regras Fiscais) se o produto é sujeito a ICMS-ST e qual a sua `mvaAplicada`.
3. **vProd, vFrete, vSeg, vIPI, vDesc:** Campos extraídos diretamente do bloco `infNFe -> det -> prod`. Todos esses valores formam a base de cálculo (`baseCalculoOrigem`).
4. **UF de Origem vs Destino:** Usado para buscar a tabela interestadual de alíquotas (4%, 7%, 12% da `aliquotaInterestadual`).

**Fluxo no Sistema:**
`XML -> Parser (v6.0) -> extra_metadata -> TaxEngineFactory -> TaxStrategy(v7.0) -> CalculationSheet (Guia Gerada).`
