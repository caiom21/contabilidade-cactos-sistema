  
**CONTABILIDADE CACTOS**

Sistema de Gestão Documental

**SOFTWARE DESIGN DOCUMENT**

| v6.0 — Automação de Ingestão & Extração de Metadados XML Parser Engine · Ponte de Inteligência v4.0 ↔ v5.0 |
| :---: |

| Versão | 6.0 — Automação de Ingestão e Extração de Metadados (XML Parser) |
| :---- | :---- |
| **Consolida** | SDD v2.0 (DB) \+ v3.0 (Design) \+ v4.0 (Storage) \+ v5.0 (Inteligência Contábil) |
| **Status** | Pronto para Implementação |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2025 |

*"A automação não elimina o contador — ela libera o contador para pensar."*

# **1\. Visão Geral & Escopo da v6.0**

## **1.1 Objetivo**

A SDD v6.0 especifica a camada de **automação de ingestão documental** do Sistema Cactos. Esta versão introduz o **XML Parser Engine**, responsável por: processar automaticamente XMLs de Notas Fiscais Eletrônicas (NFe e NFSe) imediatamente após a aprovação do scan antivírus; extrair e normalizar metadados tributários relevantes; popular o campo extra\_metadata (JSONB) sem intervenção manual do contador; e disparar a criação de rascunhos de cálculo na tabela calculation\_sheets da v5.0, eliminando o retrabalho de digitação.

Esta versão atua como a ***"ponte de inteligência"*** entre o **Bucket de Storage (v4.0)** e o **Módulo de Cálculo Tributário (v5.0)**, respeitando integralmente a arquitetura em camadas estabelecida. Nenhuma entidade das versões anteriores é removida ou renomeada.

## **1.2 Novas Entidades da v6.0**

| Entidade / Objeto | Tipo | Finalidade |
| :---- | :---- | :---- |
| nfe\_access\_key (coluna) | COLUMN | Chave de acesso NFe (44 dígitos) em documents — UNIQUE INDEX para anti-duplicidade |
| parse\_status (coluna) | COLUMN ENUM | Estado do parsing: ok / partial / error / parse\_timeout / unauthorized\_cnpj |
| xml\_parse\_jobs | TABLE | Fila de jobs de parsing com suporte a retry (até 3 tentativas) e log de erros |
| SYSTEM\_UPDATE (enum value) | ENUM EXT. | Novo valor no enum action de audit\_logs para rastrear operações automáticas do parser |
| parseNFeXML() | SERVICE FN | Função server-side (Node.js/fast-xml-parser) responsável por extrair e normalizar tags XML |
| toCentavos() | UTIL FN | Converte valor decimal (string do XML) para BigInt em centavos com precisão garantida |
| ExtractionReviewModal | UI COMPONENT | Tela de conferência onde o contador valida os dados extraídos antes de efetivar o cálculo |

## **1.3 Compatibilidade com Versões Anteriores**

* Zero breaking changes: todas as alterações são ADD COLUMN (nullable ou com DEFAULT) sobre tabelas existentes.

* O campo extra\_metadata (JSONB) já existe em documents desde a v5.0 — a v6.0 apenas define e padroniza seu schema interno.

* A função logAudit() da v4.0 §6.1 é reutilizada sem modificação; apenas o valor 'SYSTEM\_UPDATE' é adicionado ao enum action.

* Compatibilidade total com v2.0 → v3.0 → v4.0 → v5.0 é garantida.

# **2\. Motor de Extração XML (Parser Engine)**

## **2.1 Especificação Técnica da Biblioteca**

O processamento server-side de XMLs de Notas Fiscais utiliza a biblioteca **fast-xml-parser v4.x** (npm). Esta biblioteca foi selecionada por: performance superior a 10MB/s em XMLs de grande porte; ausência de dependências nativas (puro JS — compatível com Vercel Edge e Node.js); suporte a atributos XML e namespaces customizados; e API de parse síncrono adequada ao contexto de background job.

// Instalação (fixar versão para reprodutibilidade):  
npm install fast-xml-parser@4.4.1 \--save-exact

// Configuração recomendada:  
import { XMLParser } from "fast-xml-parser";

const parser \= new XMLParser({  
  ignoreAttributes: false,          // capturar atributos como Id, versao  
  attributeNamePrefix: "@\_",        // prefixo padrão para atributos  
  isArray: (name) \=\>               // \<det\> pode ser array ou objeto único  
    \['det', 'CNPJ', 'NCM'\].includes(name),  
  parseTagValue: true,              // converter strings numéricas em number  
  trimValues: true,                 // remover espaços desnecessários  
});

**⚠  ATENÇÃO**  
O parser deve ser executado dentro de um worker/background job (xml\_parse\_jobs) com timeout de 5 segundos via AbortController, nunca bloqueando a thread principal da API.

## **2.2 Mapeamento de Tags NFe → extra\_metadata**

A tabela abaixo define o mapeamento completo entre as tags XML da NFe (layout 4.00 — IN RFB) e os campos do objeto JSONB armazenado em documents.extra\_metadata:

| Tag XML / Campo JSONB | Tipo XML | Campo extra\_metadata | Formato Destino | Obrig. |
| :---- | :---- | :---- | :---- | :---- |
| \<CNPJ\> (emitente) | string | emitente\_cnpj | VARCHAR(18) | Sim |
| \<CNPJ\> (destinatário) | string | destinatario\_cnpj | VARCHAR(18) | Sim |
| \<chNFe\> — Chave de Acesso | string (44) | nfe\_access\_key | VARCHAR(44) UNIQUE | Sim |
| \<dhEmi\> — Data Emissão | dateTime | emissao\_at | TIMESTAMPTZ | Sim |
| \<vNF\> — Valor Total NF | decimal | valor\_total\_centavos | BIGINT (centavos) | Sim |
| \<vICMS\> — Valor ICMS Origem | decimal | icms\_origem\_centavos | BIGINT (centavos) | Sim |
| \<vIPI\> — Valor IPI | decimal | ipi\_centavos | BIGINT (centavos) | Sim |
| \<vST\> — Valor ICMS ST | decimal | icms\_st\_centavos | BIGINT (centavos) | Não |
| \<vFrete\> — Frete | decimal | frete\_centavos | BIGINT (centavos) | Não |
| \<CFOP\> (por item \<det\>) | string\[\] | cfops\_detectados | TEXT\[\] | Sim |
| \<NCM\> (por item \<det\>) | string\[\] | ncms\_detectados | TEXT\[\] | Sim |
| \<cUF\> — UF Emitente | string (2) | uf\_emitente | VARCHAR(2) | Sim |
| \<cUF\> — UF Destinatário | string (2) | uf\_destinatario | VARCHAR(2) | Sim |
| parser\_version | — | parser\_version | VARCHAR(10) | Auto |
| parsed\_at | — | parsed\_at | TIMESTAMPTZ | Auto |
| parse\_status | — | parse\_status | ENUM: ok / partial / error | Auto |
| parse\_warnings\[\] | — | parse\_warnings | JSONB array | Auto |

## **2.3 Normalização Monetária (toCentavos)**

Todos os valores monetários extraídos do XML chegam como **strings decimais com ponto** (ex: "1234.56"). O sistema os converte para **BigInt em centavos** antes de gravar no banco, garantindo precisão exata e compatibilidade com os campos BigInt da tabela calculation\_sheets.

/\*\*  
 \* Converte valor decimal do XML (string) para BigInt em centavos.  
 \* Lança ParseError se o valor não for numérico.  
 \*/  
export function toCentavos(value: string | number | undefined): bigint {  
  if (value \=== undefined || value \=== null) return 0n;  
  const str \= String(value).trim().replace(',', '.'); // normalizar vírgula BR  
  const float \= parseFloat(str);  
  if (isNaN(float)) throw new ParseError(\`Valor monetário inválido: ${value}\`);  
  // Arredondar para 2 casas antes de converter (evita floating point drift)  
  return BigInt(Math.round(float \* 100));  
}

// Exemplo:  
// toCentavos("1234.56") → 123456n  
// toCentavos("0.00")    → 0n  
// toCentavos(undefined) → 0n

# **3\. Automação do Módulo de Cálculo (v5.0 Integration)**

## **3.1 Geração Automática de Rascunhos**

Após a extração bem-sucedida dos metadados, o sistema verifica se o documento é uma **compra interestadual** — identificada pela presença de CFOPs do grupo 1.xxx ou 2.xxx nos cfops\_detectados e pela diferença entre uf\_emitente e uf\_destinatario. Nesse caso, um registro com status \= 'draft' é criado automaticamente em calculation\_sheets.

// Lógica de decisão para auto-draft:  
const isInterestadual \=  
  metadata.uf\_emitente \!== metadata.uf\_destinatario &&  
  metadata.cfops\_detectados.some(c \=\> /^\[12\]\\./.test(c));

if (isInterestadual) {  
  const taxRule \= await findBestTaxRule({  
    cfops: metadata.cfops\_detectados,  
    ncms:  metadata.ncms\_detectados,  
    uf:    metadata.uf\_emitente,  
  });

  await db.calculationSheet.create({  
    data: {  
      clientId:         document.clientId,  
      documentId:       document.id,  
      referenceMonth:   metadata.emissao\_at,  
      taxRuleVersionId: taxRule.id,  
      grossRevenue:     metadata.valor\_total\_centavos,  
      taxRateBps:       taxRule.rateFormula.bps,  
      status:           "draft",  
      calculatedBy:     SYSTEM\_USER\_ID, // UUID do usuário-sistema  
    }  
  });  
}

## **3.2 Preenchimento do extra\_metadata**

O objeto JSONB resultante do parse é gravado atomicamente no campo documents.extra\_metadata. Exemplo de payload completo:

{  
  "emitente\_cnpj":         "12.345.678/0001-99",  
  "destinatario\_cnpj":     "98.765.432/0001-11",  
  "nfe\_access\_key":        "35250412345678000199550010000012341000012341",  
  "emissao\_at":            "2025-04-15T10:32:00-03:00",  
  "valor\_total\_centavos":  150000,  
  "icms\_origem\_centavos":  18000,  
  "ipi\_centavos":          0,  
  "icms\_st\_centavos":      0,  
  "frete\_centavos":        5000,  
  "cfops\_detectados":      \["2.102", "2.403"\],  
  "ncms\_detectados":       \["84158100", "39269090"\],  
  "uf\_emitente":           "SP",  
  "uf\_destinatario":       "PE",  
  "parser\_version":        "6.0.0",  
  "parsed\_at":             "2025-04-15T13:45:22.123Z",  
  "parse\_status":          "ok",  
  "parse\_warnings":        \[\]  
}

## **3.3 Identificação de Regras Tributárias (CFOP × NCM)**

O cruzamento dos CFOPs e NCMs extraídos com a tabela tax\_rule\_versions segue a lógica de prioridade abaixo:

* 1º: Buscar regra com match exato de CFOP \+ NCM \+ UF emitente \+ is\_current \= true.

* 2º: Se não encontrado, buscar por CFOP \+ UF emitente (sem NCM específico).

* 3º: Se ainda não encontrado, retornar regra genérica de ICMS Fronteira para a UF.

* 4º: Se nenhuma regra for encontrada, marcar parse\_status \= 'partial' e incluir warning 'sem\_regra\_tributaria'.

Tabela de mapeamento CFOP → Ação automática:

| CFOP | Descrição Sumária | Regra Sugerida | Ação Automática |
| :---- | :---- | :---- | :---- |
| 1.102 / 2.102 | Compra para comercialização | ICMS Fronteira \+ diferencial de alíquota | Gerar draft em calculation\_sheets |
| 1.403 / 2.403 | Compra para uso e consumo | Diferencial de alíquota (DIFAL) | Gerar draft \+ flag DIFAL |
| 1.101 / 2.101 | Compra para industrialização | ICMS Normal \+ IPI recuperável | Gerar draft, sugerir crédito IPI |
| 6.102 / 7.102 | Venda de mercadoria | Sem obrigação de ICMS Fronteira | Apenas popular extra\_metadata |
| Outros | Não mapeado | Revisão manual requerida | parse\_status \= partial; alertar usuário |

# **4\. Validação e Segurança**

## **4.1 Check de Integridade Multitenant (CNPJ)**

Antes de qualquer operação de escrita no banco, o sistema valida se o **CNPJ do emitente ou destinatário** presente no XML corresponde a um cliente da carteira do usuário que realizou o upload, respeitando o isolamento multitenant definido na v5.0 §3.1.

async function validarCNPJTenant(cnpj: string, userId: string): Promise\<boolean\> {  
  const client \= await db.client.findFirst({  
    where: {  
      cnpj,  
      portfolio: { members: { some: { userId } } },  
    }  
  });  
  return client \!== null;  
}

// Se retornar false:  
// → document.parse\_status \= 'unauthorized\_cnpj'  
// → logAudit({ action: 'SECURITY\_EVENT', ... })  
// → Abortar enriquecimento; NÃO criar draft

## **4.2 Prevenção de Duplicidade (Chave de Acesso NFe)**

A **chave de acesso da NFe** (44 dígitos — tag \<chNFe\>) é armazenada no campo nfe\_access\_key com **índice UNIQUE**. Ao receber um upload, o sistema tenta inserir esse valor antes do parse completo. Se ocorrer violação de unicidade, o upload é rejeitado com resposta 409 Conflict contendo o ID do documento original.

// Guard de duplicidade — executado ANTES do parse completo:  
const existingDoc \= await db.document.findUnique({  
  where: { nfe\_access\_key: extractedKey }  
});

if (existingDoc) {  
  await logAudit({ action: 'DUPLICATE\_REJECTED',  
    documentId: existingDoc.id, userId });  
  throw new ConflictError(  
    \`NFe já cadastrada. ID original: ${existingDoc.id}\`  
  );  
}

## **4.3 Tratamento de Erros & Retry Logic**

A tabela a seguir especifica os cenários de falha e o comportamento esperado do sistema para cada um:

| Cenário de Erro | Condição de Detecção | Comportamento do Sistema | Log Audit |
| :---- | :---- | :---- | :---- |
| XML malformado | fast-xml-parser lança ParseError | Rejeitar; document.status → parse\_error; notificar uploader | SYSTEM\_ERROR \+ stack |
| Tag obrigatória ausente | Campo undefined pós-parse | parse\_status \= partial; preencher o que foi extraído; avisar UI | SYSTEM\_UPDATE \+ warnings\[\] |
| CNPJ não pertence à carteira | Lookup em client\_portfolios negativo | Abortar enriquecimento; status → unauthorized\_cnpj | SECURITY\_EVENT \+ user\_id |
| Chave de acesso duplicada | Violação UNIQUE nfe\_access\_key | Rejeitar upload; retornar ID do doc original | DUPLICATE\_REJECTED |
| Valor monetário inválido | parseFloat retorna NaN | parse\_status \= partial; campo \= null; warning inserido | SYSTEM\_UPDATE \+ campo |
| Timeout de parsing (\>5s) | AbortController dispara | Status → parse\_timeout; agendar retry em 2min (máx 3x) | SYSTEM\_ERROR \+ timeout |

**ℹ  NOTA**  
O campo parse\_status \= 'partial' NÃO bloqueia o acesso ao documento. O contador ainda pode visualizá-lo e preencher os campos faltantes manualmente via ExtractionReviewModal.

# **5\. Fluxo de UI e Feedback**

## **5.1 Estado Visual 'Extraindo dados...'**

Imediatamente após o scan antivírus retornar status \= 'clean', a UploadModal (v4.0 §2.3) deve transicionar para o novo estado visual **"Extraindo dados..."**, utilizando os design tokens da v3.0 com o spinner de progresso existente e a cor primária teal-600.

* O polling de status deve verificar o campo parse\_status a cada 2 segundos via WebSocket ou SSE.

* Se parse\_status \= 'ok' → abrir ExtractionReviewModal automaticamente.

* Se parse\_status \= 'partial' → abrir ExtractionReviewModal com banner de aviso amarelo.

* Se parse\_status \= 'error' ou 'parse\_timeout' → exibir modal de erro com botão 'Tentar novamente'.

## **5.2 ExtractionReviewModal — Conferência de Extração**

A tela de revisão deve exibir, em campos editáveis, todos os metadados extraídos pelo parser. O contador pode corrigir qualquer valor antes de confirmar. Campos obrigatórios ausentes devem ser destacados em vermelho.

* Componente: ExtractionReviewModal.tsx (novo, seguir design system v3.0).

* Campos de valores monetários: exibir em R$ com 2 casas decimais; internamente operar em centavos.

* CNPJ: exibir com máscara XX.XXX.XXX/XXXX-XX; validar dígitos verificadores no frontend (Zod).

* CFOPs detectados: exibir como chips deletáveis; permitir adicionar CFOPs manualmente.

* Botão 'Confirmar Extração': só habilitado quando todos os campos obrigatórios estiverem preenchidos e válidos.

* Ao confirmar: disparar PATCH /documents/:id/metadata \+ POST /calculation-sheets (se aplicável).

# **6\. Auditoria de Automação**

## **6.1 Registro de Eventos SYSTEM\_UPDATE**

Todo evento gerado pelo parser automático — sem ação direta do usuário — deve ser registrado na tabela audit\_logs com **action \= 'SYSTEM\_UPDATE'** e user\_id \= SYSTEM\_USER\_ID (UUID reservado para operações de sistema). Isso preserva o princípio de imutabilidade e rastreabilidade da v4.0 §6.1.

// Exemplo de chamada logAudit para evento do parser:  
await logAudit({  
  action:      "SYSTEM\_UPDATE",  
  userId:       SYSTEM\_USER\_ID,          // ex: "00000000-0000-0000-0000-000000000001"  
  documentId:   document.id,  
  details: {  
    event:          "XML\_PARSE\_COMPLETED",  
    parser\_version: '6.0.0',  
    parse\_status:   metadata.parse\_status,  
    tags\_extracted: Object.keys(metadata).length,  
    draft\_created:  draftCreated,         // boolean  
    tax\_rule\_id:    taxRule?.id ?? null,  
  }  
});

## **6.2 Eventos de Auditoria por Cenário**

| Evento | action | Conteúdo do details (JSONB) |
| :---- | :---- | :---- |
| Parse concluído com sucesso | SYSTEM\_UPDATE | { event: XML\_PARSE\_COMPLETED, parse\_status: 'ok', draft\_created: true/false } |
| Parse com tags ausentes | SYSTEM\_UPDATE | { event: XML\_PARSE\_COMPLETED, parse\_status: 'partial', warnings: \[...\] } |
| CNPJ não pertence à carteira | SECURITY\_EVENT | { event: CNPJ\_TENANT\_VIOLATION, cnpj\_extraido, uploaded\_by } |
| Chave de acesso duplicada | DUPLICATE\_REJECTED | { event: NFE\_DUPLICATE, nfe\_access\_key, original\_doc\_id } |
| Timeout de parsing | SYSTEM\_ERROR | { event: PARSE\_TIMEOUT, attempt: N, scheduled\_retry\_at } |
| metadata populado manualmente (UI) | DOCUMENT\_UPDATED | { event: METADATA\_MANUAL\_EDIT, fields\_changed: \[...\], user\_id } |

# **7\. Atualização do Schema Prisma (v6.0)**

## **7.1 Cronograma de Migrations**

| \# | Arquivo de Migration | Conteúdo | Depende de |
| :---- | :---- | :---- | :---- |
| 010 | add\_nfe\_access\_key.sql | ALTER documents ADD COLUMN nfe\_access\_key VARCHAR(44); CREATE UNIQUE INDEX CONCURRENTLY idx\_nfe\_access\_key ON documents(nfe\_access\_key) WHERE nfe\_access\_key IS NOT NULL; | v2.0 documents |
| 011 | add\_parse\_status\_enum.sql | CREATE TYPE parse\_status\_enum AS ENUM ('ok','partial','error','parse\_timeout','unauthorized\_cnpj'); ALTER documents ADD COLUMN parse\_status parse\_status\_enum; | 010 |
| 012 | xml\_parse\_jobs.sql | CREATE TABLE xml\_parse\_jobs (id UUID PK, document\_id FK, status, attempt INT, last\_error TEXT, scheduled\_at TIMESTAMPTZ); índice idx\_parse\_jobs\_pending. | 010, 011 |
| 013 | audit\_system\_update.sql | Adicionar valor 'SYSTEM\_UPDATE' ao enum action em audit\_logs se não existir; validar compatibilidade retroativa. | v2.0 audit\_logs |

## **7.2 Extensões ao Schema Prisma**

As extensões abaixo devem ser adicionadas ao prisma/schema.prisma existente (sem remover nada da v5.0):

// prisma/schema.prisma — Extensão v6.0

// 1\. Adicionar coluna nfe\_access\_key ao model Document existente:  
model Document {  
  // ... todas as colunas existentes v2.0–v5.0 ...

  // NOVO v6.0  
  nfeAccessKey   String?   @unique @db.VarChar(44) @map("nfe\_access\_key")  
  parseStatus    String?   @db.VarChar(30) @map("parse\_status")  
  parseJobs      XmlParseJob\[\]

  @@map("documents")  
}

// 2\. Nova tabela de fila de parse jobs:  
model XmlParseJob {  
  id             String    @id @default(uuid()) @db.Uuid  
  documentId     String    @db.Uuid @map("document\_id")  
  status         String    @default("pending") @db.VarChar(20)  
  attempt        Int       @default(0) @db.SmallInt  
  lastError      String?   @db.Text @map("last\_error")  
  scheduledAt    DateTime  @default(now()) @map("scheduled\_at") @db.Timestamptz  
  processedAt    DateTime? @map("processed\_at") @db.Timestamptz  
  createdAt      DateTime  @default(now()) @map("created\_at") @db.Timestamptz

  document       Document  @relation(fields:\[documentId\], references:\[id\], onDelete:Cascade)

  @@index(\[status, scheduledAt\], name: "idx\_parse\_jobs\_pending")  
  @@map("xml\_parse\_jobs")  
}

# **8\. Diagrama de Fluxo — Upload → Scan → Parsing → Auto-Calculation**

O diagrama abaixo representa o fluxo completo de ingestão de uma Nota Fiscal Eletrônica no Sistema Cactos, desde o upload pelo usuário até a geração automática do rascunho de cálculo tributário:

  ┌─────────────────────────────────────────────────────────────────────┐  
  │                  FLUXO DE INGESTÃO v6.0 — XML PARSER               │  
  └─────────────────────────────────────────────────────────────────────┘

  \[Usuário / Frontend\]                \[Backend — API Route\]  
        │                                       │  
        │  POST /documents/upload (multipart)   │  
        │──────────────────────────────────────►│  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  1\. Upload para Bucket  │  
        │                          │  quarantine/ (v4.0)     │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  2\. Scan Antivírus      │  
        │                          │  (ClamAV / Supabase)    │  
        │                          │  status → 'scanning'    │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │    status 'infected'?    │  3\. Resultado do Scan   │  
        │◄─ ─ ─ ─ Rejeitar ─ ─ ─ ─┤  virus\_detected → delete│  
        │                          └────────────┬────────────┘  
        │                                  status='clean'  
        │                                       │  
        │     status: 'Extraindo dados...'      │  
        │◄──────────────────────────────────────│  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  4\. parseNFeXML()       │  
        │                          │  fast-xml-parser v4     │  
        │                          │  ● Extrai tags §2.2     │  
        │                          │  ● toCentavos()         │  
        │                          │  ● Valida CNPJ (tenant) │  
        │                          │  ● Checa chave acesso   │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  5\. Popular             │  
        │                          │  extra\_metadata (JSONB) │  
        │                          │  em documents           │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  6\. CFOP/NCM ×          │  
        │                          │  tax\_rule\_versions      │  
        │                          │  → sugerir alíquota     │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  7\. Criar draft em      │  
        │                          │  calculation\_sheets     │  
        │                          │  (se compra interest.)  │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │                          ┌────────────▼────────────┐  
        │                          │  8\. logAudit()          │  
        │                          │  action: SYSTEM\_UPDATE  │  
        │                          └────────────┬────────────┘  
        │                                       │  
        │    ExtractionReviewModal aberto        │  
        │◄──────────────────────────────────────┤  
        │    (contador valida dados extraídos)  │  
        │                                       │  
        │  CONFIRMAR → efetivar calculation     │  
        │──────────────────────────────────────►│  
        │                                       │  
        │   status: draft → review / approved  │  
        │◄──────────────────────────────────────┘

# **9\. Checklist de Implementação v6.0**

|  | Tarefa | Responsável | Seção |
| :---- | :---- | :---- | :---- |
| ☐ | Instalar fast-xml-parser v4.x via npm; fixar versão no package.json | Backend | §2.1 |
| ☐ | Implementar parseNFeXML() com mapeamento completo de tags §2.2 | Backend | §2.2 |
| ☐ | Implementar toCentavos() para normalização monetária | Backend | §2.3 |
| ☐ | Executar migration 010 (nfe\_access\_key) em staging | Backend/DBA | §7.1 |
| ☐ | Executar migration 011 (parse\_status enum) | Backend/DBA | §7.1 |
| ☐ | Executar migration 012 (xml\_parse\_jobs) | Backend/DBA | §7.1 |
| ☐ | Executar migration 013 (SYSTEM\_UPDATE no audit\_logs) | Backend/DBA | §7.1 |
| ☐ | Implementar validação multitenant de CNPJ (§4.1) | Backend | §4.1 |
| ☐ | Implementar guard de chave de acesso duplicada (§4.2) | Backend | §4.2 |
| ☐ | Implementar lógica de auto-draft em calculation\_sheets (§3.1) | Backend | §3.1 |
| ☐ | Implementar cruzamento CFOP/NCM × tax\_rule\_versions (§3.3) | Backend | §3.3 |
| ☐ | Adicionar estado 'Extraindo dados...' na UploadModal (v4 §2.3) | Frontend | §5.1 |
| ☐ | Criar tela ExtractionReviewModal com campos editáveis (§5.2) | Frontend | §5.2 |
| ☐ | Conectar logAudit() ao evento SYSTEM\_UPDATE (§6) | Backend | §6 |
| ☐ | Testes unitários: parseNFeXML(), toCentavos(), validarCNPJ() | QA | §2 |
| ☐ | Testes E2E: upload de NFe real → verificar draft gerado \+ metadata | QA | §3.1 |
| ☐ | Validar retry logic para parse\_timeout em staging (§4.3) | QA/Backend | §4.3 |

# **10\. Mapa de Referências Cruzadas (v2.0 → v6.0)**

| Elemento v6.0 | Versão de Origem | Referência |
| :---- | :---- | :---- |
| users, clients, audit\_logs (base) | SDD v2.0 | v2 §3.1.1–3.1.4 — sem breaking changes |
| documents \+ storage\_path, search\_vector | SDD v4.0 | v4 §2.3 — colunas herdadas sem override |
| logAudit() function | SDD v4.0 | v4 §6.1 — reutilizada com novo valor SYSTEM\_UPDATE |
| extra\_metadata (JSONB) | SDD v5.0 | v5 §4.3 — schema interno definido pela v6.0 |
| calculation\_sheets | SDD v5.0 | v5 §5.1 — auto-draft criado pelo parser |
| tax\_rule\_versions | SDD v5.0 | v5 §5.2 — consultada para sugestão de alíquota |
| client\_portfolios / Multitenant | SDD v5.0 | v5 §3.1 — validação de CNPJ por carteira |
| Design tokens, UploadModal | SDD v3.0 \+ v4.0 | v3 §2 \+ v4 §2.3 — ExtractionReviewModal herda padrões |
| nfe\_access\_key (novo) | SDD v6.0 | §4.2 — anti-duplicidade de NFe |
| xml\_parse\_jobs (novo) | SDD v6.0 | §7.2 — fila de parsing com retry |
| parseNFeXML() (novo) | SDD v6.0 | §2.2 — engine principal de extração |
| toCentavos() (novo) | SDD v6.0 | §2.3 — normalização monetária |
| ExtractionReviewModal (novo) | SDD v6.0 | §5.2 — interface de conferência |

| SDD v6.0 — Automação de Ingestão & Extração de Metadados · Contabilidade Cactos *"A automação não elimina o contador — ela libera o contador para pensar."* |
| :---: |

