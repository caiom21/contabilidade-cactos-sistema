# Guia básico de documentos fiscais eletrônicos: NF-e, NFC-e, entradas e saídas

## 1. Objetivo

Este documento explica, em linguagem prática, os principais conceitos de documentos fiscais eletrônicos usados em sistemas comerciais, ERP, PDV e integrações fiscais.

O foco é dar base para um programador que nunca trabalhou com notas fiscais entender:

- o que é NF-e;
- o que é NFC-e;
- diferença entre nota de entrada e nota de saída;
- modelos fiscais 55 e 65;
- campos essenciais;
- fluxo básico de emissão;
- cuidados comuns em devoluções, Simples Nacional e informações tributárias.

---

## 2. O que é documento fiscal eletrônico

Documento fiscal eletrônico é um arquivo digital, geralmente em XML, que registra uma operação fiscal.

Essa operação pode ser, por exemplo:

- venda de mercadoria;
- devolução de compra;
- devolução de venda;
- transferência entre filiais;
- remessa para conserto;
- retorno de mercadoria;
- entrada por compra;
- venda ao consumidor final.

O documento fiscal eletrônico não é apenas uma impressão.  
A parte juridicamente relevante é o **XML autorizado pela SEFAZ**.

O PDF impresso, chamado normalmente de DANFE ou DANFE NFC-e, é apenas uma representação visual do XML.

---

## 3. Principais modelos de nota

### 3.1 Modelo 55 — NF-e

A **NF-e modelo 55** é a Nota Fiscal Eletrônica usada principalmente em operações com mercadorias.

É comum em:

- venda entre empresas;
- venda interestadual;
- venda para contribuinte do ICMS;
- devolução de compra;
- devolução de venda;
- remessas;
- transferências;
- operações com transportadora;
- operações com destaque de ICMS, ICMS-ST, IPI, PIS e COFINS, conforme o caso.

Exemplo:

```text
Modelo: 55
Documento: NF-e
Uso comum: venda ou devolução com maior detalhamento fiscal
Arquivo principal: XML autorizado
Representação impressa: DANFE
```

---

### 3.2 Modelo 65 — NFC-e

A **NFC-e modelo 65** é a Nota Fiscal de Consumidor Eletrônica.

É usada principalmente em venda presencial ou venda direta ao consumidor final.

É comum em:

- supermercados;
- farmácias;
- lojas de varejo;
- restaurantes;
- balcão de atendimento;
- PDV.

Exemplo:

```text
Modelo: 65
Documento: NFC-e
Uso comum: venda ao consumidor final
Arquivo principal: XML autorizado
Representação impressa: DANFE NFC-e ou cupom com QR Code
```

A NFC-e normalmente não é usada para operações complexas como remessa, transferência, devolução formal para contribuinte ou venda com transporte detalhado.

---

## 4. Diferença prática entre NF-e e NFC-e

| Critério | NF-e modelo 55 | NFC-e modelo 65 |
|---|---|---|
| Uso principal | Operações comerciais completas | Venda ao consumidor final |
| Destinatário | Empresa ou pessoa física | Normalmente consumidor final |
| Transporte | Permite dados completos | Normalmente simplificado |
| DANFE | DANFE NF-e | DANFE NFC-e |
| XML | Obrigatório | Obrigatório |
| Exige autorização SEFAZ | Sim | Sim |
| Usada em devolução | Sim, com frequência | Depende do caso |
| Usada em PDV | Não é o padrão | Sim |

---

## 5. Nota de saída

Nota de saída é a nota emitida quando a mercadoria sai da empresa.

Exemplos:

- venda de mercadoria;
- devolução de mercadoria ao fornecedor;
- transferência para filial;
- remessa para conserto;
- remessa para industrialização;
- brinde;
- bonificação;
- perda, roubo ou baixa de estoque, conforme regra fiscal aplicável.

Em sistema, a nota de saída normalmente reduz estoque.

Exemplo:

```text
Empresa vende 10 unidades de um produto.
Tipo: saída
Efeito: reduz estoque
Documento: NF-e modelo 55 ou NFC-e modelo 65
```

---

## 6. Nota de entrada

Nota de entrada registra a entrada de mercadoria na empresa.

Ela pode acontecer de duas formas:

### 6.1 Entrada por nota emitida pelo fornecedor

É o caso mais comum.

O fornecedor emite uma NF-e de venda para a empresa compradora.

No sistema do comprador, essa nota é escriturada ou importada como entrada.

Exemplo:

```text
Fornecedor emite NF-e de venda.
Empresa compradora importa XML.
Tipo interno: entrada
Efeito: aumenta estoque
```

### 6.2 Entrada por nota emitida pela própria empresa

Em alguns casos, a própria empresa precisa emitir uma NF-e de entrada.

Exemplos comuns:

- compra de produtor rural sem nota própria;
- importação;
- retorno de mercadoria;
- entrada decorrente de devolução feita por pessoa física;
- regularização fiscal, quando permitido.

Exemplo:

```text
Empresa recebe mercadoria, mas precisa documentar a entrada.
Ela emite NF-e modelo 55 de entrada.
Tipo da NF-e: entrada
```

---

## 7. Campo `tpNF`: entrada ou saída no XML

No XML da NF-e/NFC-e existe o campo `tpNF`.

Ele indica se o documento é de entrada ou saída.

```text
tpNF = 0 → entrada
tpNF = 1 → saída
```

Exemplo:

```xml
<tpNF>1</tpNF>
```

Significa que a nota é de saída.

Atenção: o conceito de entrada ou saída depende da empresa emitente da nota.

Uma mesma operação pode ser:

- saída para quem vende;
- entrada para quem compra.

---

## 8. CFOP: código fiscal da operação

CFOP significa **Código Fiscal de Operações e Prestações**.

Ele informa a natureza fiscal da operação.

A estrutura básica é:

```text
1.xxx → entrada dentro do estado
2.xxx → entrada de outro estado
3.xxx → entrada do exterior

5.xxx → saída dentro do estado
6.xxx → saída para outro estado
7.xxx → saída para o exterior
```

Exemplos comuns:

| CFOP | Uso comum |
|---|---|
| 5102 | Venda dentro do estado |
| 6102 | Venda para outro estado |
| 5405 | Venda interna de mercadoria com ICMS-ST já retido |
| 6403 | Venda interestadual com ICMS-ST |
| 1202 | Devolução de venda dentro do estado |
| 2202 | Devolução de venda de outro estado |
| 5202 | Devolução de compra dentro do estado |
| 6202 | Devolução de compra para outro estado |

A escolha do CFOP depende de:

- tipo de operação;
- origem e destino;
- finalidade da mercadoria;
- regime tributário;
- tributação do produto;
- se há ICMS-ST;
- se é venda, devolução, remessa ou retorno.

---

## 9. CST e CSOSN

CST e CSOSN indicam a tributação do ICMS no item da nota.

### 9.1 CST

Usado por empresas do regime normal.

Exemplos:

| CST | Significado simplificado |
|---|---|
| 00 | Tributada integralmente |
| 10 | Tributada com ICMS-ST |
| 20 | Com redução de base |
| 40 | Isenta |
| 41 | Não tributada |
| 50 | Suspensão |
| 60 | ICMS-ST cobrado anteriormente |
| 90 | Outras |

### 9.2 CSOSN

Usado por empresas do Simples Nacional.

Exemplos:

| CSOSN | Significado simplificado |
|---|---|
| 101 | Tributada pelo Simples com permissão de crédito |
| 102 | Tributada pelo Simples sem permissão de crédito |
| 103 | Isenção no Simples |
| 201 | Simples com ICMS-ST e permissão de crédito |
| 202 | Simples com ICMS-ST sem permissão de crédito |
| 400 | Não tributada pelo Simples |
| 500 | ICMS-ST cobrado anteriormente |
| 900 | Outros |

Em sistemas, nunca se deve escolher CST/CSOSN apenas pelo produto.  
É necessário considerar operação, regime tributário, UF, NCM, CEST e finalidade.

---

## 10. NCM e CEST

### 10.1 NCM

NCM é a classificação fiscal do produto.

Exemplo:

```text
8504.40.10
```

Ela indica o tipo de mercadoria e influencia:

- ICMS;
- ICMS-ST;
- IPI;
- PIS;
- COFINS;
- importação;
- benefícios fiscais;
- obrigações acessórias.

### 10.2 CEST

CEST é o Código Especificador da Substituição Tributária.

Ele é usado para produtos sujeitos ao regime de ICMS-ST.

Exemplo:

```text
21.001.00
```

O fato de existir CEST não significa automaticamente que haverá ST em toda operação.  
É necessário verificar:

- NCM;
- descrição do produto;
- segmento;
- UF de origem;
- UF de destino;
- convênio ou protocolo;
- legislação estadual;
- finalidade da mercadoria.

---

## 11. ICMS-ST

ICMS-ST significa ICMS por Substituição Tributária.

Na prática, o imposto das próximas etapas da cadeia é recolhido antecipadamente por um contribuinte anterior.

Exemplo:

```text
Indústria vende para distribuidor.
A indústria recolhe o ICMS próprio e também o ICMS-ST das etapas futuras.
O distribuidor revende sem destacar novamente o ICMS normal daquela mercadoria.
```

Em notas com ICMS-ST podem aparecer campos como:

- base de cálculo do ICMS-ST;
- valor do ICMS-ST;
- MVA;
- alíquota interna;
- FCP-ST, quando aplicável.

Para devolução, é importante referenciar a nota original e devolver proporcionalmente os valores da operação original, conforme a regra fiscal aplicável.

---

## 12. Simples Nacional

Empresas do Simples Nacional usam CSOSN em vez de CST de ICMS.

Em regra, uma empresa do Simples Nacional não destaca ICMS próprio como uma empresa do regime normal.

Isso afeta:

- campos de ICMS no XML;
- crédito de ICMS;
- cálculo de ICMS-ST;
- devoluções;
- mensagens fiscais;
- permissões do emissor de nota.

Exemplo:

```text
Empresa Simples Nacional vendendo mercadoria comum:
CSOSN provável: 102
ICMS destacado: normalmente não
```

Atenção: existem exceções, principalmente em ICMS-ST, diferencial de alíquota, antecipação, importação e sublimite estadual.

---

## 13. Valor aproximado dos tributos

O campo de valor aproximado dos tributos é uma informação estimada para transparência ao consumidor.

Ele pode aparecer no DANFE como:

```text
Valor aproximado dos tributos: R$ XX,XX
Fonte: IBPT
```

Esse campo:

- é informativo;
- não é ICMS destacado;
- não é ICMS-ST;
- não gera crédito fiscal por si só;
- não altera o total da nota;
- pode depender da configuração do emissor.

Em devoluções feitas por empresas do Simples Nacional, alguns sistemas não permitem informar manualmente esse valor.

Justificativa simples:

```text
O valor aproximado dos tributos é apenas informativo, conforme a Lei da Transparência. 
Na devolução emitida pelo Simples Nacional, o sistema não permite preencher esse campo manualmente. 
Isso não afeta a validade da NF-e, nem os valores fiscais da devolução, pois não se trata de imposto destacado ou crédito tributário.
```

---

## 14. DANFE não é a nota fiscal

Um erro comum é tratar o DANFE como se fosse a nota.

Na prática:

```text
XML autorizado = documento fiscal
DANFE = representação impressa
```

O DANFE serve para acompanhar mercadoria, facilitar conferência e mostrar informações principais.

O que deve ser armazenado e validado pelo sistema é o XML autorizado.

---

## 15. Fluxo básico de emissão de NF-e ou NFC-e

Fluxo simplificado:

```text
1. Usuário preenche dados da operação.
2. Sistema monta o XML.
3. XML é assinado com certificado digital.
4. Sistema envia o XML para a SEFAZ.
5. SEFAZ valida regras fiscais e técnicas.
6. SEFAZ autoriza ou rejeita.
7. Se autorizado, o sistema grava XML + protocolo.
8. Sistema gera DANFE ou DANFE NFC-e.
```

O documento só existe fiscalmente após autorização da SEFAZ, salvo casos específicos de contingência.

---

## 16. Autorização, rejeição e denegação

### 16.1 Autorização

A nota foi aceita pela SEFAZ.

```text
Status: autorizado
Pode circular mercadoria, quando aplicável.
```

### 16.2 Rejeição

A nota foi recusada por erro técnico ou fiscal.

Exemplos:

- NCM inválido;
- CFOP incompatível;
- erro no destinatário;
- total da nota divergente;
- XML malformado;
- CST/CSOSN incompatível;
- ausência de informação obrigatória.

Nota rejeitada não tem validade fiscal.

### 16.3 Denegação

A SEFAZ bloqueia a nota por irregularidade cadastral do emitente ou destinatário.

A numeração fica inutilizada para aquela nota.

---

## 17. Cancelamento

Uma NF-e ou NFC-e autorizada pode ser cancelada dentro do prazo legal, desde que a operação ainda não tenha ocorrido ou conforme regras da UF.

Cancelamento não é devolução.

Diferença:

```text
Cancelamento: desfaz a nota original.
Devolução: cria uma nova nota para retornar a mercadoria ou desfazer economicamente a operação.
```

---

## 18. Carta de Correção

Carta de Correção Eletrônica, ou CC-e, serve para corrigir alguns erros da NF-e.

Não pode ser usada para corrigir campos que alterem:

- valor do imposto;
- base de cálculo;
- alíquota;
- quantidade;
- valor da operação;
- destinatário;
- remetente;
- dados que mudem a essência da operação.

Para erro relevante, pode ser necessário cancelar ou emitir nota complementar/devolução, conforme o caso.

---

## 19. Devolução

Devolução é uma nova nota fiscal que referencia a nota original.

Exemplo:

```text
Compra original:
Fornecedor emite NF-e de venda para a empresa.

Devolução:
Empresa compradora emite NF-e de devolução para o fornecedor.
```

Pontos importantes:

- referenciar a chave da NF-e original;
- usar CFOP de devolução;
- devolver produto, quantidade e valores compatíveis;
- observar ICMS, ICMS-ST, IPI e demais tributos conforme a nota original e o regime do emitente;
- informar dados adicionais quando necessário.

A devolução não precisa ser visualmente idêntica ao DANFE original.  
O importante é que o XML contenha os dados fiscais obrigatórios e esteja autorizado pela SEFAZ.

---

## 20. Entrada x saída em devolução

A devolução pode confundir programadores.

Exemplo:

### Compra original

Fornecedor vende para empresa.

Para o fornecedor:

```text
Tipo: saída
CFOP: 5102 ou 6102
```

Para a empresa compradora:

```text
Tipo interno no ERP: entrada
```

### Devolução da compra

Empresa compradora devolve para o fornecedor.

Para a empresa compradora:

```text
Tipo da NF-e emitida: saída
CFOP: 5202 ou 6202
```

Para o fornecedor que recebe:

```text
Tipo interno no ERP: entrada
```

Resumo:

```text
Quem emite a devolução de compra está emitindo uma nota de saída.
Quem recebe a devolução registra uma entrada.
```

---

## 21. Campos essenciais em uma NF-e

Uma NF-e modelo 55 normalmente possui:

- emitente;
- destinatário;
- produtos;
- NCM;
- CFOP;
- unidade;
- quantidade;
- valor unitário;
- valor total;
- CST ou CSOSN;
- base e valor de impostos, quando aplicável;
- transporte;
- pagamento;
- informações adicionais;
- chave de acesso;
- protocolo de autorização.

Para programar, o ideal é pensar em três camadas:

```text
1. Dados comerciais: produto, cliente, preço, quantidade.
2. Dados fiscais: CFOP, CST/CSOSN, NCM, CEST, impostos.
3. Dados técnicos: XML, assinatura, certificado, protocolo, status SEFAZ.
```

---

## 22. Diferença entre total de produto e total da nota

O total dos produtos nem sempre é igual ao total da nota.

A nota pode conter:

- frete;
- seguro;
- desconto;
- outras despesas;
- IPI;
- ICMS-ST;
- FCP-ST;
- valor de importação;
- acréscimos.

Exemplo:

```text
Total dos produtos: R$ 100,00
Frete: R$ 20,00
ICMS-ST: R$ 15,00
Total da nota: R$ 135,00
```

Em sistemas, não calcule total da nota apenas somando produtos.  
Use a regra correta de totalização do XML.

---

## 23. XML: estrutura simplificada

Exemplo didático e incompleto:

```xml
<NFe>
  <infNFe>
    <ide>
      <mod>55</mod>
      <tpNF>1</tpNF>
      <natOp>Venda de mercadoria</natOp>
    </ide>

    <emit>
      <CNPJ>00000000000000</CNPJ>
      <xNome>Empresa Emitente</xNome>
    </emit>

    <dest>
      <CNPJ>11111111111111</CNPJ>
      <xNome>Empresa Destinatária</xNome>
    </dest>

    <det nItem="1">
      <prod>
        <cProd>001</cProd>
        <xProd>Produto exemplo</xProd>
        <NCM>85044010</NCM>
        <CFOP>6102</CFOP>
        <qCom>1.0000</qCom>
        <vUnCom>100.00</vUnCom>
        <vProd>100.00</vProd>
      </prod>

      <imposto>
        <ICMS>
          <!-- CST ou CSOSN conforme regime -->
        </ICMS>
      </imposto>
    </det>

    <total>
      <ICMSTot>
        <vProd>100.00</vProd>
        <vNF>100.00</vNF>
      </ICMSTot>
    </total>
  </infNFe>
</NFe>
```

---

## 24. Cuidados para programadores

### 24.1 Não misturar regras comerciais com regras fiscais

Preço, desconto e estoque são regras comerciais.

CFOP, CST, CSOSN, ICMS-ST, NCM e CEST são regras fiscais.

O sistema deve permitir parametrização fiscal sem alterar a lógica comercial.

---

### 24.2 Não fixar CFOP por produto

O mesmo produto pode ter CFOP diferente dependendo da operação.

Exemplo:

```text
Produto X vendido dentro do estado: CFOP 5102
Produto X vendido para outro estado: CFOP 6102
Produto X devolvido ao fornecedor do estado: CFOP 5202
Produto X devolvido ao fornecedor de outro estado: CFOP 6202
```

---

### 24.3 Não assumir que NFC-e é uma NF-e simplificada

A NFC-e tem finalidade própria.

Ela não substitui a NF-e modelo 55 em todas as situações.

---

### 24.4 Guardar XML autorizado

O sistema deve armazenar:

- XML enviado;
- XML autorizado com protocolo;
- DANFE gerado;
- eventos: cancelamento, carta de correção, inutilização, manifestação etc.

O XML autorizado é o documento principal.

---

### 24.5 Validar status na SEFAZ

Não basta gerar XML.

O sistema precisa controlar status:

```text
em digitação
assinado
enviado
autorizado
rejeitado
cancelado
denegado
inutilizado
```

---

## 25. Glossário rápido

| Termo | Significado |
|---|---|
| NF-e | Nota Fiscal Eletrônica |
| NFC-e | Nota Fiscal de Consumidor Eletrônica |
| DANFE | Documento Auxiliar da NF-e |
| XML | Arquivo digital da nota |
| SEFAZ | Secretaria da Fazenda |
| CFOP | Código Fiscal da Operação |
| CST | Código de Situação Tributária |
| CSOSN | Código usado no Simples Nacional |
| NCM | Classificação fiscal da mercadoria |
| CEST | Código de produto sujeito à ST |
| ICMS | Imposto estadual sobre circulação de mercadorias |
| ICMS-ST | ICMS por substituição tributária |
| FCP | Fundo de Combate à Pobreza |
| IBPT | Fonte usada para estimativa de tributos aproximados |
| tpNF | Campo do XML que indica entrada ou saída |
| Modelo 55 | NF-e |
| Modelo 65 | NFC-e |

---

## 26. Resumo final para implementação

Para um sistema fiscal funcionar corretamente, ele precisa separar:

```text
Documento:
- NF-e modelo 55
- NFC-e modelo 65

Direção:
- entrada
- saída

Operação:
- venda
- compra
- devolução
- remessa
- retorno
- transferência

Regime:
- Simples Nacional
- Regime Normal

Tributação:
- CFOP
- CST ou CSOSN
- NCM
- CEST
- ICMS
- ICMS-ST
- PIS
- COFINS
- IPI, quando aplicável

Status:
- autorizado
- rejeitado
- cancelado
- denegado
```

Regra prática:

```text
A nota fiscal não é apenas uma venda impressa.
Ela é um documento fiscal eletrônico, autorizado pela SEFAZ, com regras próprias por operação, regime tributário, produto e UF.
```
