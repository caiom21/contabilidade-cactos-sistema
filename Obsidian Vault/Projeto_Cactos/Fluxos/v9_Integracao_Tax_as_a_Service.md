**CONTABILIDADE CACTOS**

Sistema de Gestão Documental

**SOFTWARE DESIGN DOCUMENT**

| v9.0 — Integração Tax-as-a-Service · Systax API · Motor de Conformidade Tributária Nacional |
| :---: |

| Versão | 9.0 — Integração Systax API (Tax-as-a-Service) |
| :---- | :---- |
| **Consolida** | SDD v2.0 (DB) + v3.0 (Design) + v4.0 (Storage) + v5.0 (Inteligência) + v6.0 (XML Parser) + v7.0 (Engine de Cálculo) + v8.0 (Auditoria/Contestação) |
| **Depende de** | SDD v6.0 (`extra_metadata` + `toCentavos()`) + v7.0 (`TaxRegime`) + v8.0 (`AuditResult`) |
| **Substitui parcialmente** | v7.0 §5 (tabelas manuais de alíquotas por UF) + v8.0 §3 (Playwright Scraper) |
| **Status** | Pronto para Implementação |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2026 |
| **Base Legal** | LC 87/1996, LC 123/2006, LC 214/2024 (IBS/CBS), Convênios ICMS — todos os 27 estados |

*"Conformidade tributária não é um ponto de chegada — é uma integração contínua."*

---

# **1. Visão Geral & Escopo da v9.0**

## **1.1 Objetivo**

A SDD v9.0 especifica a **Integração Tax-as-a-Service (TaaS)** com a **Systax API**, substituindo as tabelas manuais de alíquotas por UF introduzidas na v7.0 por consultas em tempo real a uma fonte de verdade tributária externa, cobrindo os **27 estados brasileiros** com atualização contínua de legislação.

Paralelamente, esta versão **aposenta o Playwright Scraper (v8.0 §3)** como mecanismo de obtenção de alíquotas. O scraper era frágil por depender de seletores CSS de terceiros; a Systax API oferece uma interface contratual estável, resposta em JSON estruturado, suporte a ST/MVA/DIFAL/IBS/CBS e SLA documentado.

O resultado é um ciclo completo e automatizado: **XML ingerido (v6.0) → payload montado → Systax consultada → impostos comparados → divergência calculada (v8.0) → contestação gerada**, tudo sem tabelas estáticas a manter.

## **1.2 O que Muda e o que Permanece**

| Componente | Antes (v7.0/v8.0) | Depois (v9.0) | Status |
| :---- | :---- | :---- | :---- |
| Fonte das alíquotas | `tax_rule_versions` (tabela manual PE) | Systax API (27 estados, tempo real) | **Substituído** |
| Scraping do Econet | `PlaywrightScraperService` (v8.0) | Systax `/api/v2/consulta` | **Aposentado** |
| Cálculo de ICMS/ST/DIFAL | Funções internas v7.0 | Systax calcula e retorna valores | **Delegado à API** |
| Fórmulas de gross-up (v7.0 §3.1) | `calcNovaBase()`, `roundBpsToHalfUp()` | Mantidas como fallback offline | **Preservadas** |
| Comparação de divergência (v8.0 §4) | `calcDivergencia()` em BigInt | Reutilizada sem modificação | **Preservada** |
| Geração de contestação (v8.0 §5) | `generateContestationDraft()` | Enriquecida com `fundamento` da Systax | **Aprimorada** |
| `audit_jobs` / `contestation_drafts` | Tabelas v8.0 | Mantidas; novas colunas adicionadas | **Estendido** |

## **1.3 Novas Entidades da v9.0**

| Entidade / Objeto | Tipo | Finalidade |
| :---- | :---- | :---- |
| `SystaxIntegrationService` | Service Class | Gerencia autenticação, envio de payload e tratamento de respostas da Systax |
| `SystaxPayload` | TypeScript Interface | Payload tipado para `POST /api/v2/consulta` |
| `SystaxResponse` | TypeScript Interface | Resposta tipada da Systax, mapeada do schema OpenAPI |
| `SystaxImpostoItem` | TypeScript Interface | Tipagem do objeto `impostos[]` retornado por item |
| `buildSystaxPayload()` | Service Function | Converte `extra_metadata` (v6.0) + dados do cliente em `SystaxPayload` |
| `parseSystaxResponse()` | Service Function | Extrai valores de ICMS, ST e DIFAL da resposta e converte para BigInt |
| `SystaxCacheService` | Service Class | Cache Redis/in-memory por `ncm:uf_origem:uf_destino:regime:mes` |
| `systax_query_logs` | Nova Tabela | Log auditável de cada consulta realizada à Systax |
| `systax_log_id` | Nova Coluna | FK em `documents` → `systax_query_logs` |
| `systax_queried_at` | Nova Coluna | Timestamp da última consulta Systax por documento |
| `systax_cache_hit` | Nova Coluna | Flag: a consulta foi servida do cache? |
| `SystaxFallbackMode` | TypeScript Enum | `API_OK \| CACHE_HIT \| FALLBACK_V7 \| OFFLINE` |

## **1.4 Compatibilidade com Versões Anteriores**

- **Zero breaking changes:** `toCentavos()` (v6.0), `applyTaxEngine()` (v7.0) e `calcDivergencia()` (v8.0) são preservados integralmente.
- A v7.0 Engine passa a ser o **fallback offline** quando a Systax estiver indisponível — não é removida.
- As tabelas `audit_jobs` e `contestation_drafts` (v8.0) recebem apenas novas colunas nullable.
- O `ExtractionReviewModal` (v6.0) e o `AuditPanelModal` (v8.0) são estendidos, não substituídos.
- Migrations são numeradas continuando a partir da #021 (última da v8.0 foi #020).

---

# **2. Segurança de Credenciais**

> **Esta seção vem antes da arquitetura porque é pré-requisito absoluto de implementação. Nenhum código que referencie as chaves Systax deve ser escrito antes de seguir estas regras.**

## **2.1 Regras Estritas de Armazenamento**

A Systax API autentica via dois headers HTTP: `app-key` e `account-key`. Ambas as chaves são **segredos de produção** e devem obedecer às seguintes regras sem exceção:

| Regra | Descrição | Proibido |
| :---- | :---- | :---- |
| **Nunca em código-fonte** | As chaves jamais devem aparecer em nenhum arquivo `.ts`, `.js`, `.json` ou de configuração versionado | Hardcoded em qualquer arquivo rastreado pelo git |
| **Variáveis de ambiente exclusivamente** | Lidas via `process.env` em tempo de execução | Interpoladas em strings de template em módulos importáveis |
| **`.env` no `.gitignore`** | O arquivo `.env` local deve estar listado no `.gitignore` de raiz do projeto | Commit de `.env`, `.env.local`, `.env.production` |
| **Secrets Manager em produção** | Em staging e produção, injetar via secret manager da plataforma (Railway Secrets, Vercel Env Vars, AWS Secrets Manager) — nunca via arquivo de disco | Arquivos `.env` em servidores de produção |
| **Rotação semestral** | As chaves devem ser rotacionadas a cada 6 meses ou imediatamente após qualquer exposição suspeita | Chaves de vida indeterminada |
| **Logs nunca expõem chaves** | Nenhum logger deve serializar os headers HTTP de saída | `console.log(headers)`, `logger.info(request)` |

## **2.2 Definição das Variáveis de Ambiente**

```bash
# .env.example  — versionar ESTE arquivo (sem valores reais)
# Copiar para .env e preencher localmente

# Systax API — Tax-as-a-Service
SYSTAX_BASE_URL=https://taxapi.asisprojetos.com.br
SYSTAX_APP_KEY=your_app_key_here
SYSTAX_ACCOUNT_KEY=your_account_key_here

# Cache TTL em segundos (padrão: 30 dias = 2592000)
SYSTAX_CACHE_TTL_SECONDS=2592000

# Limiar de contestação em centavos (padrão: R$ 100,00)
CONTESTATION_THRESHOLD_CENTAVOS=10000
```

## **2.3 Acesso Seguro em TypeScript**

```typescript
// src/config/systax.config.ts

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    throw new Error(
      `[SystaxConfig] Variável de ambiente obrigatória não definida: ${key}. ` +
      `Consulte .env.example para configuração.`
    );
  }
  return value.trim();
}

export const systaxConfig = {
  baseUrl:    requireEnv('SYSTAX_BASE_URL'),
  appKey:     requireEnv('SYSTAX_APP_KEY'),
  accountKey: requireEnv('SYSTAX_ACCOUNT_KEY'),
  cacheTtl:   parseInt(process.env.SYSTAX_CACHE_TTL_SECONDS ?? '2592000', 10),
  threshold:  BigInt(process.env.CONTESTATION_THRESHOLD_CENTAVOS ?? '10000'),
} as const;

// Verificação no startup da aplicação (src/startup.ts):
export function verifySystaxConfig(): void {
  systaxConfig; // força execução de requireEnv() — lança erro antes de aceitar requests
  console.info('[SystaxConfig] Credenciais verificadas com sucesso.');
}
```

---

# **3. Mapeamento de Ingestão: `extra_metadata` → Payload Systax**

## **3.1 Tabela de Mapeamento Completo**

A tabela abaixo define como cada campo do `extra_metadata` (v6.0 §2.2) alimenta o payload `POST /api/v2/consulta` da Systax. Os campos de regime e CNAE são resolvidos a partir do registro `Client` no banco de dados.

| Campo `extra_metadata` (v6.0) | Campo Systax Payload | Transformação | Obrigatório |
| :---- | :---- | :---- | :---- |
| `uf_emitente` | `emitente.uf` | Direto (string 2 chars) | Sim |
| `uf_destinatario` | `destinatario.uf` | Direto | Sim |
| `emitente_cnpj` | — (lookup `clients`) | Busca `client.regimeIcms` e `client.cnae` | Sim |
| `destinatario_cnpj` | — (lookup `clients`) | Busca `client.regimeIcms` e `client.cnae` | Sim |
| `ncms_detectados[0..n]` | `itens[i].ncm` | Um item por NCM único detectado | Sim |
| `cfops_detectados[0..n]` | `itens[i].cfop` | Correspondência por posição com NCM | Sim |
| `valor_total_centavos` | `itens[i].valorTotal` | `Number(centavos) / 100` (float para API) | Sim |
| `ipi_centavos` | — (incorporado ao `valorTotal`) | Somado se IPI compõe base | Não |
| `emissao_at` | `data` | ISO 8601 string | Sim |
| Sempre `"E"` (entrada) | `operacao` | Fixo: operação de entrada de NF | Sim |
| `client.contribuinteIcms` | `emitente.contribuinteIcms` | Boolean do cadastro | Sim |
| `client.regimeIcms` | `emitente.regimeIcms` | Enum numérico Systax (§3.3) | Sim |
| `client.cnae` | `emitente.cnae` | String formato `XXXX-X/XX` | Recomend. |
| `destinatario.contribuinteIcms` | `destinatario.contribuinteIcms` | Boolean do cadastro | Sim |
| `destinatario.regimeIcms` | `destinatario.regimeIcms` | Enum numérico Systax | Sim |
| Derivado do CFOP (`5xxx`/`6xxx`) | `consumidorFinal` | `true` se CFOP indica consumidor final | Sim |
| `cstOrigem` (por item) | `itens[i].cstOrigem` | CST de origem do item (ex: `"0"`, `"4"`) | Recomend. |

## **3.2 Interface TypeScript do Payload**

```typescript
// src/systax/types/payload.ts

export interface SystaxParticipante {
  cnae:              string;          // Ex: "4711-3/01"
  cnaesSecundarios?: string[];
  uf:                string;          // Ex: "PE", "SP"
  codigoPais:        string;          // Sempre "105" (Brasil)
  contribuinteIpi:   boolean;
  contribuinteIcms:  boolean;
  regimePisCofins:   number;          // ID numérico Systax
  regimeIcms:        number;          // ID numérico Systax (§3.3)
}

export interface SystaxItemPayload {
  ncm:                  string;       // 8 dígitos. Ex: "22021000"
  ex?:                  string;       // EX-TIPI, se aplicável
  cest?:                string;       // Código CEST para ST
  todosEnquadramentos:  boolean;      // true = buscar todos os enquadramentos
  todosCclassTribs:     boolean;      // true = retornar todas as classificações
  cstOrigem:            string;       // CST origem. Ex: "0" nacional, "4" importado
  cfop:                 string;       // Ex: "5101", "6101"
  naturezaOperacao?:    number;       // ID Systax — obtido via GET /identificador/natureza-operacao
  valorTotal:           number;       // Float em reais (NOT centavos — API não aceita BigInt)
}

export interface SystaxConsultaPayload {
  operacao:       'E' | 'S';          // Sempre "E" (Entrada) para o Cactos
  data:           string;             // ISO 8601. Ex: "2026-04-25T19:22:03.000Z"
  emitente:       SystaxParticipante;
  destinatario:   SystaxParticipante;
  consumidorFinal: boolean;
  itens:          SystaxItemPayload[];
}
```

## **3.3 Mapeamento de Regimes Tributários → IDs Systax**

Os IDs numéricos de `regimeIcms` e `regimePisCofins` são obtidos via `GET /api/v1/identificador/regime-icms` e `GET /api/v1/identificador/regime-pis-cofins`. Os valores devem ser cacheados na tabela `systax_regime_ids` (seeded via migration) para não depender de lookup em runtime:

```typescript
// src/systax/constants/regime-ids.ts

/** IDs do endpoint GET /api/v1/identificador/regime-icms */
export const REGIME_ICMS_IDS = {
  SIMPLES_NACIONAL:          1,
  LUCRO_PRESUMIDO:           2,
  LUCRO_REAL:                3,
  MEI:                       4,
  ISENTO:                    5,
  NAO_CONTRIBUINTE:          6,
} as const;

/** IDs do endpoint GET /api/v1/identificador/regime-pis-cofins */
export const REGIME_PIS_COFINS_IDS = {
  LUCRO_PRESUMIDO_CUMULATIVO: 1,
  LUCRO_REAL_NAO_CUMULATIVO:  2,
  SIMPLES_NACIONAL:           3,
  ISENTO:                     4,
} as const;

/** Mapeamento do TaxRegime interno (v7.0) → ID Systax */
export function taxRegimeToSystaxId(regime: string): number {
  const map: Record<string, number> = {
    'SIMPLES_NACIONAL': REGIME_ICMS_IDS.SIMPLES_NACIONAL,
    'NORMAL':           REGIME_ICMS_IDS.LUCRO_PRESUMIDO, // default; refinar com dados do cliente
    'ICMS_ST':          REGIME_ICMS_IDS.LUCRO_PRESUMIDO,
    'ATIVO_CONSUMO':    REGIME_ICMS_IDS.LUCRO_PRESUMIDO,
    'MEI':              REGIME_ICMS_IDS.MEI,
  };
  return map[regime] ?? REGIME_ICMS_IDS.LUCRO_PRESUMIDO;
}
```

## **3.4 Função `buildSystaxPayload()`**

```typescript
// src/systax/build-payload.ts

import { db } from '@/lib/db';
import { SystaxConsultaPayload, SystaxItemPayload } from './types/payload';
import { taxRegimeToSystaxId, REGIME_PIS_COFINS_IDS } from './constants/regime-ids';

export async function buildSystaxPayload(
  meta:       Record<string, unknown>,
  clientId:   string,
): Promise<SystaxConsultaPayload> {

  // 1. Buscar dados do cliente destinatário
  const client = await db.client.findUniqueOrThrow({
    where:  { id: clientId },
    select: {
      cnae:             true,
      regimeTributario: true,  // 'SIMPLES_NACIONAL' | 'NORMAL' | ...
      contribuinteIcms: true,
      contribuinteIpi:  true,
    }
  });

  // 2. Buscar dados do emitente (por CNPJ no cadastro de fornecedores)
  const emitenteCnpj = meta.emitente_cnpj as string;
  const fornecedor   = await db.supplier.findUnique({
    where:  { cnpj: emitenteCnpj },
    select: { cnae: true, regimeTributario: true, contribuinteIcms: true },
  });

  const emitente = {
    cnae:              fornecedor?.cnae ?? '4711-3/01', // fallback: comércio varejista
    uf:                meta.uf_emitente as string,
    codigoPais:        '105',
    contribuinteIpi:   false,
    contribuinteIcms:  fornecedor?.contribuinteIcms ?? true,
    regimePisCofins:   REGIME_PIS_COFINS_IDS.LUCRO_PRESUMIDO_CUMULATIVO,
    regimeIcms:        taxRegimeToSystaxId(fornecedor?.regimeTributario ?? 'NORMAL'),
  };

  const destinatario = {
    cnae:              client.cnae ?? '6920-6/01',
    uf:                meta.uf_destinatario as string,
    codigoPais:        '105',
    contribuinteIpi:   client.contribuinteIpi,
    contribuinteIcms:  client.contribuinteIcms,
    regimePisCofins:   client.regimeTributario === 'SIMPLES_NACIONAL'
                         ? REGIME_PIS_COFINS_IDS.SIMPLES_NACIONAL
                         : REGIME_PIS_COFINS_IDS.LUCRO_PRESUMIDO_CUMULATIVO,
    regimeIcms:        taxRegimeToSystaxId(client.regimeTributario),
  };

  // 3. Montar itens — um por NCM detectado
  const ncms:   string[] = (meta.ncms_detectados  as string[]) ?? [];
  const cfops:  string[] = (meta.cfops_detectados as string[]) ?? [];
  const valorTotal       = Number(meta.valor_total_centavos as bigint) / 100;

  const itens: SystaxItemPayload[] = ncms.map((ncm, i) => ({
    ncm,
    todosEnquadramentos: true,
    todosCclassTribs:    true,
    cstOrigem:           '0',   // nacional; refinar via CST do XML por item
    cfop:                cfops[i] ?? cfops[0] ?? '1102',
    valorTotal:          valorTotal / Math.max(ncms.length, 1),
  }));

  // 4. Detectar consumidor final via CFOP (5xxx sem contribuinte → consumidor final)
  const consumidorFinal = !client.contribuinteIcms;

  return {
    operacao:        'E',
    data:            (meta.emissao_at as string) ?? new Date().toISOString(),
    emitente,
    destinatario,
    consumidorFinal,
    itens,
  };
}
```

---

# **4. Interface de Resposta da Systax**

## **4.1 Tipagem TypeScript da Resposta**

```typescript
// src/systax/types/response.ts

export type SystaxGrupoImposto =
  | 'ICMS'
  | 'IPI'
  | 'PIS_COFINS'
  | 'DIFAL'
  | 'IBS'
  | 'CBS'
  | 'ST';

export interface SystaxImpostoItem {
  // Identificação
  grupo:                  SystaxGrupoImposto;
  descricao:              string;
  cclassTrib:             string;
  cst:                    string;

  // Fundamento legal (campo-chave para contestação)
  fundamento:             string;    // Ex: "Decreto PE nº 54.008/2023 art. 3º"
  alerta?:                string;

  // Alíquotas e base
  aliquota:               number;    // Float 0–100
  aliquotaIcms:           number;
  aliquotaFcp:            number;
  valorBase:              number;    // Float em reais
  valorImposto:           number;    // Float em reais — VALOR PRINCIPAL
  valorImpostoIcms:       number;
  valorImpostoFcp:        number;

  // Benefício fiscal e redução
  percentualReducao:      number;
  cargaTributariaReducao: number;
  fundamentoReducao?:     string;

  // Diferimento
  percentualDiferimento:  number;
  fundamentoDiferimento?: string;

  // Substituição Tributária (ST)
  stAntecipacao:          boolean;
  stAliquota:             number;
  stAliquotaIcms:         number;
  stPercentualMva:        number;    // MVA vigente (%)
  stValorBase:            number;
  stValorImposto:         number;    // Float em reais — ST A RECOLHER
  stValorImpostoIcms:     number;
  stFundamento?:          string;
  stVigenciaInicial?:     string;
  stVigenciaFinal?:       string;

  // DIFAL
  difalValorBase:         number;
  difalValor:             number;    // Float em reais
  difalValorFcp:          number;

  // IBS / CBS (Reforma Tributária LC 214/2024)
  aliquotaIbs:            number;
  aliquotaCbs:            number;
  valorImpostoIbs:        number;
  valorImpostoCbs:        number;

  // Vigência da regra
  vigenciaInicial:        string;    // ISO 8601
  vigenciaFinal:          string;

  // Controle de alteração (monitoring)
  alteracoes?:            Array<{ campo: string; anterior: unknown; atual: unknown }>;
  adicionado?:            boolean;
  removido?:              boolean;
}

export interface SystaxResponseItem {
  ncm:         string;
  ex?:         string;
  cest?:       string;
  cfop:        string;
  valorTotal:  number;
  impostos:    SystaxImpostoItem[];
}

export interface SystaxConsultaResponse {
  operacao:        string;
  data:            string;
  emitente:        Record<string, unknown>;
  destinatario:    Record<string, unknown>;
  consumidorFinal: boolean;
  itens:           SystaxResponseItem[];
}
```

## **4.2 Extração de Valores Fiscais → BigInt**

```typescript
// src/systax/parse-response.ts

import { SystaxConsultaResponse, SystaxImpostoItem } from './types/response';
import { toCentavos } from '@/lib/utils'; // v6.0 §2.3

export interface ExtractedTaxValues {
  icmsCalculado:   bigint;   // ICMS total da operação
  stCalculado:     bigint;   // ICMS ST total
  difalCalculado:  bigint;   // DIFAL total
  mvaVigente:      number;   // % MVA conforme Systax
  fundamentoLegal: string;   // Fundamento legal do ICMS (para contestação)
  aliquotaIcms:    bigint;   // Alíquota em basis points (ex: 2050n = 20,5%)
  aliquotaSt:      bigint;   // Alíquota ST em bps
  vigenciaInicial: Date;
  vigenciaFinal:   Date | null;
  ibsCalculado:    bigint;   // IBS (Reforma Tributária)
  cbsCalculado:    bigint;   // CBS (Reforma Tributária)
}

/**
 * Encontra o bloco de impostos do grupo ICMS no primeiro item da resposta.
 * Em NFs com múltiplos itens, agregar todos os itens.
 */
export function parseSystaxResponse(response: SystaxConsultaResponse): ExtractedTaxValues {
  // Agregar impostos de todos os itens
  let icmsTotal    = 0;
  let stTotal      = 0;
  let difalTotal   = 0;
  let ibsTotal     = 0;
  let cbsTotal     = 0;
  let fundamentoLegal = 'LC 87/1996 e legislação estadual vigente';
  let aliquotaIcms    = 0;
  let aliquotaSt      = 0;
  let mvaVigente      = 0;
  let vigIni          = new Date().toISOString();
  let vigFim: string | null = null;

  for (const item of response.itens) {
    for (const imposto of item.impostos) {
      switch (imposto.grupo) {
        case 'ICMS':
          icmsTotal     += imposto.valorImposto + imposto.valorImpostoFcp;
          aliquotaIcms   = imposto.aliquotaIcms;
          fundamentoLegal = imposto.fundamento || fundamentoLegal;
          vigIni         = imposto.vigenciaInicial ?? vigIni;
          vigFim         = imposto.vigenciaFinal ?? null;
          break;

        case 'ST':
          stTotal   += imposto.stValorImposto;
          aliquotaSt = imposto.stAliquotaIcms;
          mvaVigente = imposto.stPercentualMva;
          break;

        case 'DIFAL':
          difalTotal += imposto.difalValor + imposto.difalValorFcp;
          if (!fundamentoLegal.includes('DIFAL')) {
            fundamentoLegal += ` | DIFAL: ${imposto.fundamento}`;
          }
          break;

        case 'IBS':
          ibsTotal += imposto.valorImpostoIbs;
          break;

        case 'CBS':
          cbsTotal += imposto.valorImpostoCbs;
          break;
      }
    }
  }

  return {
    // Converter float (reais) → BigInt (centavos) via toCentavos()
    icmsCalculado:   toCentavos(icmsTotal.toFixed(2)),
    stCalculado:     toCentavos(stTotal.toFixed(2)),
    difalCalculado:  toCentavos(difalTotal.toFixed(2)),
    ibsCalculado:    toCentavos(ibsTotal.toFixed(2)),
    cbsCalculado:    toCentavos(cbsTotal.toFixed(2)),
    mvaVigente,
    fundamentoLegal,
    aliquotaIcms:    BigInt(Math.round(aliquotaIcms * 100)),  // ex: 20.5 → 2050n
    aliquotaSt:      BigInt(Math.round(aliquotaSt   * 100)),
    vigenciaInicial: new Date(vigIni),
    vigenciaFinal:   vigFim ? new Date(vigFim) : null,
  };
}
```

---

# **5. Arquitetura do `SystaxIntegrationService`**

## **5.1 Classe Principal**

```typescript
// src/systax/systax-integration.service.ts

import { systaxConfig }       from '@/config/systax.config';
import { SystaxCacheService } from './cache.service';
import { buildSystaxPayload } from './build-payload';
import { parseSystaxResponse, ExtractedTaxValues } from './parse-response';
import { logSystaxQuery }     from './query-logger';
import { applyTaxEngine }     from '@/tax-engine';            // v7.0 fallback
import { buildTaxEngineInput }from '@/tax-engine/adapters/from-extra-metadata';
import { SystaxConsultaResponse } from './types/response';

export type SystaxFallbackMode = 'API_OK' | 'CACHE_HIT' | 'FALLBACK_V7' | 'OFFLINE';

export interface SystaxConsultaResult {
  values:       ExtractedTaxValues;
  fallbackMode: SystaxFallbackMode;
  logId?:       string;             // UUID em systax_query_logs
  cacheKey?:    string;
}

export class SystaxIntegrationService {
  private readonly cache = new SystaxCacheService();

  /**
   * Ponto de entrada principal.
   * Tenta: (1) cache → (2) Systax API → (3) fallback v7.0 Engine
   */
  async consultar(
    meta:     Record<string, unknown>,
    clientId: string,
    documentId: string,
  ): Promise<SystaxConsultaResult> {

    const cacheKey = this.cache.buildKey(meta, clientId);

    // ── 1. Tentar cache ───────────────────────────────────────────────
    const cached = await this.cache.get(cacheKey);
    if (cached) {
      return { values: cached, fallbackMode: 'CACHE_HIT', cacheKey };
    }

    // ── 2. Tentar Systax API ──────────────────────────────────────────
    let logId: string | undefined;
    try {
      const payload  = await buildSystaxPayload(meta, clientId);
      const response = await this.callSystaxApi(payload);
      const values   = parseSystaxResponse(response);

      // Gravar no cache e no log
      await this.cache.set(cacheKey, values);
      logId = await logSystaxQuery({
        documentId,
        cacheKey,
        payload,
        response,
        fallbackMode: 'API_OK',
      });

      return { values, fallbackMode: 'API_OK', logId, cacheKey };

    } catch (err) {
      console.error('[SystaxIntegrationService] API indisponível. Modo fallback:', err);

      // ── 3. Fallback: Engine v7.0 ──────────────────────────────────
      try {
        const engineInput  = await buildTaxEngineInput(meta as any, documentId, clientId);
        const engineOutput = applyTaxEngine(engineInput);

        const fallbackValues: ExtractedTaxValues = {
          icmsCalculado:   engineOutput.icmsDestino,
          stCalculado:     engineOutput.icmsSt ?? 0n,
          difalCalculado:  engineOutput.valorDifal ?? 0n,
          mvaVigente:      Number(engineOutput.baseIcmsSt ?? 0n),
          fundamentoLegal: 'Cálculo interno (v7.0) — Systax indisponível',
          aliquotaIcms:    engineInput.aliquotaInterna,
          aliquotaSt:      0n,
          vigenciaInicial: new Date(),
          vigenciaFinal:   null,
          ibsCalculado:    0n,
          cbsCalculado:    0n,
        };

        logId = await logSystaxQuery({
          documentId,
          cacheKey,
          payload:      null,
          response:     null,
          fallbackMode: 'FALLBACK_V7',
          error:        (err as Error).message,
        });

        return { values: fallbackValues, fallbackMode: 'FALLBACK_V7', logId };

      } catch {
        // ── 4. Modo offline total ─────────────────────────────────
        logId = await logSystaxQuery({
          documentId,
          cacheKey,
          payload:      null,
          response:     null,
          fallbackMode: 'OFFLINE',
          error:        (err as Error).message,
        });

        throw new SystaxOfflineError(
          'Systax API e Engine v7.0 indisponíveis. Operação não pode ser calculada automaticamente.',
          logId,
        );
      }
    }
  }

  /**
   * Executa o HTTP POST para a Systax API com autenticação via headers.
   */
  private async callSystaxApi(
    payload: unknown,
  ): Promise<SystaxConsultaResponse[]> {
    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 10_000); // 10s timeout

    try {
      const response = await fetch(
        `${systaxConfig.baseUrl}/api/v2/consulta`,
        {
          method:  'POST',
          signal:  controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'app-key':      systaxConfig.appKey,        // ← header de autenticação
            'account-key':  systaxConfig.accountKey,    // ← header de autenticação
          },
          body: JSON.stringify([payload]),  // API espera array
        }
      );

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new SystaxApiError(
          `Systax retornou HTTP ${response.status}: ${body}`,
          response.status,
        );
      }

      const data: SystaxConsultaResponse[] = await response.json();
      return data;

    } finally {
      clearTimeout(timeout);
    }
  }
}

export class SystaxApiError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'SystaxApiError';
  }
}

export class SystaxOfflineError extends Error {
  constructor(message: string, public readonly logId?: string) {
    super(message);
    this.name = 'SystaxOfflineError';
  }
}
```

---

# **6. Cache de Consultas**

## **6.1 Estratégia e Chave de Cache**

O objetivo do cache é **evitar chamadas duplicadas à Systax para o mesmo produto/operação no mesmo mês**, reduzindo custos de API. A chave é determinística e cobre todos os parâmetros que influenciam o resultado tributário:

```
ncm:{NCM}:uf_origem:{UF_O}:uf_dest:{UF_D}:regime:{REGIME}:cfop:{CFOP}:mes:{YYYY-MM}
```

**Exemplos de chaves:**
```
ncm:22021000:uf_origem:SP:uf_dest:PE:regime:SIMPLES_NACIONAL:cfop:1102:mes:2026-04
ncm:84158100:uf_origem:SC:uf_dest:BA:regime:NORMAL:cfop:2102:mes:2026-04
```

**TTL:** 30 dias (`SYSTAX_CACHE_TTL_SECONDS=2592000`). Regras tributárias mudam geralmente com vigência mensal; uma nova consulta no próximo mês captura qualquer alteração legislativa. Alterações urgentes podem ser forçadas via `SystaxCacheService.invalidate(key)`.

## **6.2 Implementação (Redis / In-Memory)**

```typescript
// src/systax/cache.service.ts

import { ExtractedTaxValues } from './parse-response';
import { systaxConfig }       from '@/config/systax.config';

/**
 * Implementação com Redis (produção) ou Map em memória (desenvolvimento/testes).
 * Injetar via DI para facilitar mock em testes.
 */
export class SystaxCacheService {
  // Em produção: substituir por cliente Redis (ioredis)
  private store = new Map<string, { value: ExtractedTaxValues; expiresAt: number }>();

  buildKey(meta: Record<string, unknown>, clientId: string): string {
    const ncm    = ((meta.ncms_detectados  as string[]) ?? [])[0] ?? 'unknown';
    const cfop   = ((meta.cfops_detectados as string[]) ?? [])[0] ?? 'unknown';
    const ufO    = (meta.uf_emitente       as string) ?? 'XX';
    const ufD    = (meta.uf_destinatario   as string) ?? 'XX';
    const regime = 'REGIME'; // resolve via clientId em implementação completa
    const mes    = new Date().toISOString().slice(0, 7); // "YYYY-MM"
    return `ncm:${ncm}:uf_origem:${ufO}:uf_dest:${ufD}:regime:${regime}:cfop:${cfop}:mes:${mes}`;
  }

  async get(key: string): Promise<ExtractedTaxValues | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: ExtractedTaxValues): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + (systaxConfig.cacheTtl * 1_000),
    });
  }

  async invalidate(key: string): Promise<void> {
    this.store.delete(key);
  }

  /** Invalida todas as entradas de um NCM específico (ex: após atualização legislativa). */
  async invalidateByNcm(ncm: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(`ncm:${ncm}:`)) this.store.delete(key);
    }
  }
}
```

## **6.3 Monitoramento de Alterações via Systax**

A Systax oferece `GET /api/v2/regra-tributaria/alteracao?data=YYYY-MM-DD` para detectar NCMs com regras alteradas. Um **cron job diário** deve consultar esse endpoint e invalidar as entradas de cache correspondentes:

```typescript
// src/systax/jobs/cache-invalidation.job.ts

export async function runDailyCacheInvalidation(cache: SystaxCacheService): Promise<void> {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  const response = await fetch(
    `${systaxConfig.baseUrl}/api/v2/regra-tributaria/alteracao?data=${yesterday}`,
    {
      headers: {
        'app-key':     systaxConfig.appKey,
        'account-key': systaxConfig.accountKey,
      }
    }
  );

  if (!response.ok) return;

  const alteracoes: Array<{ ncm: string }> = await response.json();

  for (const alt of alteracoes) {
    await cache.invalidateByNcm(alt.ncm);
    console.info(`[CacheInvalidation] Cache invalidado para NCM ${alt.ncm}`);
  }
}
```

---

# **7. Lógica de Auditoria de Divergência**

## **7.1 Comparação XML × Systax (BigInt)**

Após a consulta à Systax, o sistema compara os valores retornados com os valores destacados no XML original da NF. A comparação é sempre em `BigInt` centavos, reutilizando `calcDivergencia()` da v8.0 §4.1.

```typescript
// src/systax/audit.ts

import { toCentavos } from '@/lib/utils';                   // v6.0 §2.3
import { calcDivergencia } from '@/audit-engine/compare';   // v8.0 §4.1
import { ExtractedTaxValues } from './parse-response';
import { AuditResult } from '@/audit-engine/types';

export interface SystaxAuditInput {
  documentId:     string;
  meta:           Record<string, unknown>;  // extra_metadata v6.0
  systaxValues:   ExtractedTaxValues;
  fallbackMode:   string;
  logId?:         string;
}

export interface SystaxAuditOutput {
  icmsDivergencia:  AuditResult;    // compara vICMS do XML vs Systax
  stDivergencia?:   AuditResult;    // compara vST do XML vs Systax (se houver ST)
  difalDivergencia?: AuditResult;   // compara DIFAL
  totalDivergencia: bigint;         // soma de todas as divergências
  recommendsContestation: boolean;
  contestationReasons: string[];    // lista de motivos para a carta
}

export function runSystaxAudit(input: SystaxAuditInput): SystaxAuditOutput {
  const { meta, systaxValues, documentId } = input;

  // Valores do XML (já em BigInt centavos pelo v6.0 parser)
  const icmsXml   = BigInt(meta.icms_origem_centavos as number);
  const stXml     = BigInt(meta.icms_st_centavos     as number ?? 0);

  // Comparação ICMS principal
  const icmsAudit  = calcDivergencia(icmsXml, {
    icmsDestino:    systaxValues.icmsCalculado,
    valorDifal:     systaxValues.difalCalculado,
    icmsSt:         systaxValues.stCalculado,
    warnings:       [],
  } as any, { uf: meta.uf_destinatario as string } as any, documentId);

  // Comparação ST (se NF tinha ST destacada)
  let stAudit: AuditResult | undefined;
  if (stXml > 0n) {
    stAudit = calcDivergencia(stXml, {
      icmsDestino: systaxValues.stCalculado,
      warnings:    [],
    } as any, { uf: meta.uf_destinatario as string } as any, `${documentId}-st`);
  }

  const totalDivergencia =
    icmsAudit.divergenciaCentavos +
    (stAudit?.divergenciaCentavos ?? 0n);

  const recommendsContestation = totalDivergencia > (
    BigInt(process.env.CONTESTATION_THRESHOLD_CENTAVOS ?? '10000')
  );

  const reasons: string[] = [];
  if (icmsAudit.divergenciaCentavos > 0n) {
    reasons.push(
      `ICMS: destacado R$ ${fmtCents(icmsXml)}, correto R$ ${fmtCents(systaxValues.icmsCalculado)}` +
      ` | Δ R$ ${fmtCents(icmsAudit.divergenciaCentavos)}` +
      ` | ${systaxValues.fundamentoLegal}`
    );
  }
  if (stAudit && stAudit.divergenciaCentavos > 0n) {
    reasons.push(
      `ICMS-ST: destacado R$ ${fmtCents(stXml)}, correto R$ ${fmtCents(systaxValues.stCalculado)}` +
      ` | Δ R$ ${fmtCents(stAudit.divergenciaCentavos)}`
    );
  }

  return {
    icmsDivergencia:        icmsAudit,
    stDivergencia:          stAudit,
    totalDivergencia,
    recommendsContestation,
    contestationReasons:    reasons,
  };
}

function fmtCents(c: bigint): string {
  return `${(Number(c) / 100).toFixed(2)}`;
}
```

## **7.2 Tabela de Decisão — Auditoria Systax**

| Condição | `audit_status` | Ação do Sistema |
| :---- | :---- | :---- |
| Δ_total = R$ 0,00 | `ok` | Badge verde. Fundamento Systax exibido como referência |
| Δ_total ≤ R$ 100,00 | `ok` | Diferença exibida em cinza. Nota informativa |
| R$ 100,00 < Δ_total ≤ R$ 500,00 | `divergent` | Banner laranja + rascunho de contestação com `fundamentoLegal` da Systax |
| Δ_total > R$ 500,00 | `divergent` | Banner vermelho + contestação + notificação push ao contador responsável |
| `fallbackMode = FALLBACK_V7` | `divergent` (warning) | Banner amarelo: "Systax indisponível — cálculo via motor interno. Revalidar quando API retornar" |
| `fallbackMode = OFFLINE` | `error` | Banner cinza-escuro: erro bloqueante; auditoria não pode ser concluída |

---

# **8. Log de Consultas Systax (`systax_query_logs`)**

## **8.1 Finalidade**

A tabela `systax_query_logs` garante **rastreabilidade completa** de cada chamada realizada à Systax: payload enviado, resposta recebida, modo de fallback e eventual erro. Esta tabela é a evidência auditável exigida por processos de contestação fiscal.

```typescript
// src/systax/query-logger.ts

import { db } from '@/lib/db';

export async function logSystaxQuery(params: {
  documentId:   string;
  cacheKey:     string;
  payload:      unknown;
  response:     unknown;
  fallbackMode: string;
  error?:       string;
}): Promise<string> {
  const record = await db.systaxQueryLog.create({
    data: {
      documentId:   params.documentId,
      cacheKey:     params.cacheKey,
      payloadJson:  params.payload ? JSON.stringify(params.payload) : null,
      responseJson: params.response ? JSON.stringify(params.response) : null,
      fallbackMode: params.fallbackMode,
      lastError:    params.error ?? null,
      queriedAt:    new Date(),
    }
  });
  return record.id;
}
```

---

# **9. Diagrama de Sequência**

```
  ┌──────────────────────────────────────────────────────────────────────────┐
  │    SEQUÊNCIA: Frontend → Backend → Systax API → Comparação → Database    │
  └──────────────────────────────────────────────────────────────────────────┘

  Frontend          Backend (API Route)       SystaxIntegrationService   Systax API   Database
     │                      │                            │                    │           │
     │  POST /audit/systax  │                            │                    │           │
     │  { documentId, uf }  │                            │                    │           │
     │─────────────────────►│                            │                    │           │
     │                      │                            │                    │           │
     │                      │  1. Busca extra_metadata   │                    │           │
     │                      │─────────────────────────────────────────────────────────────►│
     │                      │◄─────────────────────────────────────────────────────────────│
     │                      │                            │                    │           │
     │                      │  2. consultar()            │                    │           │
     │                      │───────────────────────────►│                    │           │
     │                      │                            │                    │           │
     │                      │                  3. cache.get(key)              │           │
     │                      │                  HIT? ─► retorna cached         │           │
     │                      │                  MISS? ─► continua              │           │
     │                      │                            │                    │           │
     │                      │                  4. buildSystaxPayload()        │           │
     │                      │                            │                    │           │
     │                      │                  5. POST /api/v2/consulta       │           │
     │                      │                            │   app-key: ***     │           │
     │                      │                            │   account-key: *** │           │
     │                      │                            │───────────────────►│           │
     │                      │                            │                    │           │
     │                      │                            │  SystaxResponse[]  │           │
     │                      │                            │◄───────────────────│           │
     │                      │                            │                    │           │
     │                      │                  6. parseSystaxResponse()       │           │
     │                      │                     → ExtractedTaxValues        │           │
     │                      │                     → toCentavos() → BigInt     │           │
     │                      │                            │                    │           │
     │                      │                  7. cache.set(key, values)      │           │
     │                      │                            │                    │           │
     │                      │                  8. logSystaxQuery()            │           │
     │                      │                            │─────────────────────────────────►│
     │                      │                            │                    │           │
     │                      │◄───────────────────────────│                    │           │
     │                      │  ConsultaResult            │                    │           │
     │                      │                            │                    │           │
     │                      │  9. runSystaxAudit()       │                    │           │
     │                      │  Δ = |Systax - XML|        │                    │           │
     │                      │  BigInt (centavos)         │                    │           │
     │                      │                            │                    │           │
     │                      │  10. Δ > R$ 100,00?        │                    │           │
     │                      │  SIM → generateContestationDraft()              │           │
     │                      │─────────────────────────────────────────────────────────────►│
     │                      │                            │                    │           │
     │                      │  11. persistAuditResult()  │                    │           │
     │                      │  + documents.systax_log_id = logId              │           │
     │                      │  + documents.systax_queried_at = now()          │           │
     │                      │─────────────────────────────────────────────────────────────►│
     │                      │◄─────────────────────────────────────────────────────────────│
     │                      │                            │                    │           │
     │  AuditPanelModal     │                            │                    │           │
     │◄─────────────────────│                            │                    │           │
     │  { divergencia,      │                            │                    │           │
     │    fundamento,       │                            │                    │           │
     │    draftId? }        │                            │                    │           │

  ──────────── Caminho de Fallback (Systax indisponível) ────────────

     │                      │                  5'. Systax timeout/erro        │           │
     │                      │                      SystaxApiError lançada     │           │
     │                      │                            │                    │           │
     │                      │                  6'. applyTaxEngine() v7.0      │           │
     │                      │                      TaxEngineOutput            │           │
     │                      │                            │                    │           │
     │                      │                  7'. logSystaxQuery(FALLBACK_V7)│           │
     │                      │                            │─────────────────────────────────►│
     │                      │                            │                    │           │
     │  AuditPanelModal     │                            │                    │           │
     │◄─────────────────────│                            │                    │           │
     │  banner: amarelo     │                            │                    │           │
     │  "Cálculo interno    │                            │                    │           │
     │   (Systax offline)"  │                            │                    │           │
```

---

# **10. Atualização do Schema Prisma (v9.0)**

## **10.1 Cronograma de Migrations**

| # | Arquivo de Migration | Conteúdo | Depende de |
| :---- | :---- | :---- | :---- |
| 021 | `create_systax_query_logs.sql` | `CREATE TABLE systax_query_logs (id UUID PK, document_id FK, cache_key TEXT, payload_json JSONB, response_json JSONB, fallback_mode VARCHAR(20), last_error TEXT, queried_at TIMESTAMPTZ, created_at TIMESTAMPTZ)`; índice `idx_systax_logs_document` | v6.0 documents |
| 022 | `add_systax_columns_to_documents.sql` | `ALTER documents ADD COLUMN systax_log_id UUID REFERENCES systax_query_logs(id), ADD COLUMN systax_queried_at TIMESTAMPTZ, ADD COLUMN systax_cache_hit BOOLEAN DEFAULT false` | 021 |
| 023 | `create_systax_regime_ids.sql` | `CREATE TABLE systax_regime_ids (id SERIAL PK, tipo VARCHAR(20), descricao TEXT, systax_id INTEGER UNIQUE)` + seed dos IDs de §3.3 | — |
| 024 | `add_supplier_regime.sql` | `CREATE TABLE suppliers (id UUID PK, cnpj VARCHAR(18) UNIQUE, cnae VARCHAR(10), regime_tributario VARCHAR(20), contribuinte_icms BOOLEAN DEFAULT true, created_at TIMESTAMPTZ)` | v2.0 |
| 025 | `add_client_cnae.sql` | `ALTER clients ADD COLUMN cnae VARCHAR(10), ADD COLUMN contribuinte_ipi BOOLEAN DEFAULT false, ADD COLUMN regime_pis_cofins INTEGER` | v2.0 clients |

## **10.2 Extensões ao Schema Prisma**

```prisma
// prisma/schema.prisma — Extensão v9.0

model Document {
  // ... campos v6.0 → v8.0 (intocados) ...

  // NOVO v9.0
  systaxLogId       String?   @db.Uuid @map("systax_log_id")
  systaxQueriedAt   DateTime? @map("systax_queried_at") @db.Timestamptz
  systaxCacheHit    Boolean   @default(false) @map("systax_cache_hit")

  systaxLog         SystaxQueryLog? @relation(fields: [systaxLogId], references: [id])

  @@map("documents")
}

model SystaxQueryLog {
  id            String    @id @default(uuid()) @db.Uuid
  documentId    String    @db.Uuid @map("document_id")
  cacheKey      String    @db.Text @map("cache_key")
  payloadJson   Json?     @map("payload_json")
  responseJson  Json?     @map("response_json")
  fallbackMode  String    @db.VarChar(20) @map("fallback_mode")
  // Valores: "API_OK" | "CACHE_HIT" | "FALLBACK_V7" | "OFFLINE"
  lastError     String?   @db.Text @map("last_error")
  queriedAt     DateTime  @default(now()) @map("queried_at") @db.Timestamptz
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz

  document      Document?
  @@index([documentId], name: "idx_systax_logs_document")
  @@map("systax_query_logs")
}

model SystaxRegimeId {
  id          Int    @id @default(autoincrement())
  tipo        String @db.VarChar(20)  // "ICMS" | "PIS_COFINS"
  descricao   String @db.Text
  systaxId    Int    @unique @map("systax_id")

  @@map("systax_regime_ids")
}

model Supplier {
  id               String   @id @default(uuid()) @db.Uuid
  cnpj             String   @unique @db.VarChar(18)
  cnae             String?  @db.VarChar(10)
  regimeTributario String   @default("NORMAL") @db.VarChar(20) @map("regime_tributario")
  contribuinteIcms Boolean  @default(true) @map("contribuinte_icms")
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz

  @@map("suppliers")
}

// Adições ao model Client existente:
model Client {
  // ... campos v2.0 → v8.0 ...

  // NOVO v9.0
  cnae             String?  @db.VarChar(10)
  contribuinteIpi  Boolean  @default(false) @map("contribuinte_ipi")
  regimePisCofins  Int?     @map("regime_pis_cofins")  // ID Systax de §3.3

  @@map("clients")
}
```

---

# **11. Tratamento de Erros — Tabela de Cenários**

| Cenário | Detecção | Comportamento | `fallbackMode` | Log |
| :---- | :---- | :---- | :---- | :---- |
| Sistax retorna HTTP 200 | Resposta OK | Fluxo normal | `API_OK` | `systax_query_logs` |
| Cache hit (mesma chave/mês) | `cache.get()` ≠ null | Retorna imediatamente, sem chamada HTTP | `CACHE_HIT` | Sem novo log |
| Systax retorna HTTP 401/403 | `response.ok = false` | Alerta crítico para o responsável técnico; sem fallback automático | `OFFLINE` | `SYSTEM_ERROR + invalid_credentials` |
| Systax retorna HTTP 429 (rate limit) | `response.status = 429` | Aguarda `Retry-After` header; se exceder 10s, usa fallback v7.0 | `FALLBACK_V7` | `SYSTEM_ERROR + rate_limited` |
| Systax retorna HTTP 500+ | `response.ok = false` | Fallback imediato para Engine v7.0 | `FALLBACK_V7` | `SYSTEM_ERROR + systax_5xx` |
| Timeout (> 10s) | `AbortController` | Fallback imediato para Engine v7.0 | `FALLBACK_V7` | `SYSTEM_ERROR + request_timeout` |
| Credenciais não configuradas | `requireEnv()` no startup | Erro bloqueante na inicialização — aplicação não sobe | `OFFLINE` | Log de startup |
| NCM não encontrado na Systax | `impostos[]` vazio | Warning; usa alíquota padrão PE 20,5% + log | `API_OK` (parcial) | `parse_warnings` |
| Reforma Tributária (IBS/CBS) | `grupo = 'IBS'/'CBS'` | Capturado em `ibsCalculado`/`cbsCalculado`; exibido como informativo | `API_OK` | Normal |
| Engine v7.0 também falha | Exceção em `applyTaxEngine()` | `SystaxOfflineError` propagada; UI bloqueia aprovação | `OFFLINE` | `SYSTEM_ERROR + full_offline` |

---

# **12. Checklist de Implementação v9.0**

| | Tarefa | Responsável | Seção |
| :---- | :---- | :---- | :---- |
| ☐ | Criar `.env.example` com variáveis Systax documentadas; confirmar `.gitignore` | Backend/DevOps | §2.2 |
| ☐ | Implementar `systax.config.ts` com `requireEnv()` e verificação no startup | Backend | §2.3 |
| ☐ | Executar migration 021 (`systax_query_logs`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 022 (colunas `systax_*` em `documents`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 023 (seed de `systax_regime_ids`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 024 (tabela `suppliers`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 025 (colunas `cnae` + `regime_pis_cofins` em `clients`) | Backend/DBA | §10.1 |
| ☐ | Implementar `SystaxParticipante`, `SystaxItemPayload`, `SystaxConsultaPayload` | Backend | §3.2 |
| ☐ | Implementar `taxRegimeToSystaxId()` com mapeamento `TaxRegime` → ID numérico | Backend | §3.3 |
| ☐ | Implementar `buildSystaxPayload()` com lookup de `Client` e `Supplier` | Backend | §3.4 |
| ☐ | Implementar tipagem completa `SystaxImpostoItem` e `SystaxConsultaResponse` | Backend | §4.1 |
| ☐ | Implementar `parseSystaxResponse()` com agregação de itens e `toCentavos()` | Backend | §4.2 |
| ☐ | Implementar `SystaxIntegrationService.consultar()` com lógica cache → API → fallback | Backend | §5.1 |
| ☐ | Implementar `callSystaxApi()` com headers de autenticação e AbortController 10s | Backend | §5.1 |
| ☐ | Implementar `SystaxCacheService` com TTL mensal e `invalidateByNcm()` | Backend | §6.2 |
| ☐ | Implementar `runDailyCacheInvalidation()` consumindo `/api/v2/regra-tributaria/alteracao` | Backend | §6.3 |
| ☐ | Configurar cron job diário para `runDailyCacheInvalidation()` | DevOps | §6.3 |
| ☐ | Implementar `runSystaxAudit()` reutilizando `calcDivergencia()` (v8.0) | Backend | §7.1 |
| ☐ | Implementar `logSystaxQuery()` para persistência em `systax_query_logs` | Backend | §8.1 |
| ☐ | Atualizar `generateContestationDraft()` (v8.0) para usar `fundamentoLegal` da Systax | Backend | §7.1 |
| ☐ | Aposentar `PlaywrightScraperService` (v8.0): remover dependência `playwright` do `package.json` | Backend | §1.2 |
| ☐ | Atualizar `AuditPanelModal` para exibir `fallbackMode` e fundamento legal da Systax | Frontend | §7.2 |
| ☐ | Adicionar badge "Fonte: Systax" com data da última consulta no painel de auditoria | Frontend | §7.2 |
| ☐ | Testes unitários: `buildSystaxPayload()`, `parseSystaxResponse()`, `runSystaxAudit()` | QA | §4.2 / §7.1 |
| ☐ | Testes de integração: mock da Systax API com respostas para ICMS/ST/DIFAL/IBS | QA | §5.1 |
| ☐ | Teste de fallback: simular timeout Systax → verificar `FALLBACK_V7` ativado | QA | §5.1 |
| ☐ | Teste de cache: duas consultas idênticas no mesmo mês → verificar `CACHE_HIT` | QA | §6.2 |
| ☐ | Teste de invalidação: alterar NCM no Systax mock → verificar `invalidateByNcm()` | QA | §6.3 |
| ☐ | Teste E2E: Upload XML → Systax consulta → divergência → contestação com fundamento legal | QA | §9 |
| ☐ | Verificar que `app-key` e `account-key` não aparecem em nenhum log de aplicação | Security | §2.1 |
| ☐ | Configurar rotação semestral das chaves no secret manager da plataforma | DevOps | §2.1 |

---

# **13. Diagrama de Fluxo Completo — v6.0 → v7.0 → v8.0 → v9.0**

```
  ┌──────────────────────────────────────────────────────────────────────┐
  │              FLUXO COMPLETO DO SISTEMA CACTOS — v9.0                  │
  └──────────────────────────────────────────────────────────────────────┘

  [Upload XML]
       │
  ┌────▼─────────────────────────┐
  │  v6.0 — XML Parser Engine    │  parseNFeXML() + toCentavos()
  │  documents.extra_metadata    │  → emitente_cnpj, ncms_detectados,
  │  icms_origem_centavos, icms_st_centavos...
  └────┬─────────────────────────┘
       │
  ┌────▼─────────────────────────┐
  │  v7.0 — Tax Engine (Fallback)│  applyTaxEngine() preservado
  │  calculation_sheets (draft)  │  Ativado apenas se Systax offline
  └────┬─────────────────────────┘
       │
  ┌────▼──────────────────────────────────────────────────────────────┐
  │  v9.0 — SystaxIntegrationService                                   │
  │                                                                    │
  │  [Usuário confirma revisão no ExtractionReviewModal]               │
  │         │                                                          │
  │  ┌──────▼──────────────┐   HIT?                                   │
  │  │  SystaxCacheService │──────► ExtractedTaxValues (cached)        │
  │  │  buildKey(ncm/uf/   │                                           │
  │  │  regime/mes)        │   MISS?                                   │
  │  └──────┬──────────────┘     │                                     │
  │         │                    ▼                                     │
  │  ┌──────▼──────────────────────────┐                              │
  │  │  buildSystaxPayload()           │                              │
  │  │  extra_metadata → SystaxPayload │                              │
  │  └──────┬──────────────────────────┘                              │
  │         │                                                          │
  │  ┌──────▼──────────────────────────┐                              │
  │  │  POST /api/v2/consulta          │                              │
  │  │  app-key + account-key headers  │                              │
  │  │  AbortController timeout: 10s   │                              │
  │  └──────┬──────────────────────────┘                              │
  │         │  OK              Erro/Timeout                            │
  │         │                  │                                       │
  │         │          ┌───────▼────────────┐                         │
  │         │          │  applyTaxEngine()  │ ← FALLBACK v7.0         │
  │         │          │  FALLBACK_V7       │                         │
  │         │          └───────┬────────────┘                         │
  │         │                  │                                       │
  │  ┌──────▼──────────────────▼──────────┐                           │
  │  │  parseSystaxResponse()              │                           │
  │  │  → icmsCalculado (BigInt centavos)  │                           │
  │  │  → stCalculado   (BigInt centavos)  │                           │
  │  │  → fundamentoLegal (string)         │                           │
  │  └──────┬──────────────────────────────┘                           │
  │         │                                                          │
  │  ┌──────▼──────────────────────────────┐                          │
  │  │  runSystaxAudit()                   │                          │
  │  │  Δ_icms = |Systax - XML.vICMS|     │                          │
  │  │  Δ_st   = |Systax - XML.vST  |     │                          │
  │  │  Δ_total = Δ_icms + Δ_st           │                          │
  │  └──────┬──────────────────────────────┘                          │
  │         │                                                          │
  │  Δ_total ≤ R$100 → status=ok → badge verde                       │
  │  Δ_total > R$100 → status=divergent                               │
  │    → generateContestationDraft() com fundamento Systax            │
  │    → banner laranja/vermelho                                       │
  │         │                                                          │
  │  logSystaxQuery() → systax_query_logs                             │
  │  documents.systax_log_id = logId                                   │
  └───────────────────────────────────────────────────────────────────┘
       │
  [Contador → AuditPanelModal — Fonte: Systax]
  [Contestar] → ContestationDraftModal com fundamento legal automático
  [Aceitar]   → audit_status = 'ok'
```

---

# **14. Mapa de Referências Cruzadas (v2.0 → v9.0)**

| Elemento v9.0 | Versão de Origem | Referência |
| :---- | :---- | :---- |
| `users`, `clients`, `audit_logs` | SDD v2.0 | v2 §3.1 — sem breaking changes |
| `logAudit()` | SDD v4.0 | v4 §6.1 — reutilizada com eventos de §10.1 |
| `toCentavos()` | SDD v6.0 | v6 §2.3 — conversão float Systax → BigInt centavos |
| `extra_metadata` (entrada) | SDD v5.0 + v6.0 | v5 §4.3 + v6 §2.2 — fonte do payload Systax |
| `parseNFeXML()` | SDD v6.0 | v6 §2.2 — produz `icms_origem_centavos`, `icms_st_centavos` |
| `applyTaxEngine()` | SDD v7.0 | v7 §6 — fallback offline quando Systax indisponível |
| `buildTaxEngineInput()` | SDD v7.0 | v7 §7.1 — usado no caminho de fallback |
| `TaxRegime` enum | SDD v7.0 | v7 §2.1 — mapeado para ID numérico Systax |
| `calcDivergencia()` | SDD v8.0 | v8 §4.1 — reutilizada sem modificação |
| `generateContestationDraft()` | SDD v8.0 | v8 §5.1 — enriquecida com `fundamentoLegal` Systax |
| `audit_jobs` / `contestation_drafts` | SDD v8.0 | v8 §6.1 / §5.1 — estendidas com dados Systax |
| `AuditPanelModal` | SDD v8.0 | v8 §7.1 — badge "Fonte: Systax" adicionado |
| `PlaywrightScraperService` | SDD v8.0 | **APOSENTADO** — substituído pela Systax API |
| `SystaxIntegrationService` (novo) | SDD v9.0 | §5.1 — serviço principal de integração TaaS |
| `buildSystaxPayload()` (novo) | SDD v9.0 | §3.4 — constrói payload a partir do `extra_metadata` |
| `parseSystaxResponse()` (novo) | SDD v9.0 | §4.2 — extrai BigInt de impostos da resposta |
| `SystaxCacheService` (novo) | SDD v9.0 | §6.2 — cache mensal por NCM/UF/regime |
| `runSystaxAudit()` (novo) | SDD v9.0 | §7.1 — auditoria ICMS + ST usando Systax |
| `systaxConfig` (novo) | SDD v9.0 | §2.3 — leitura segura de credenciais via env |
| `systax_query_logs` (novo) | SDD v9.0 | §8.1 — rastreabilidade de chamadas à API |
| `suppliers` (novo) | SDD v9.0 | §10.2 — cadastro de fornecedores com regime tributário |
| `SystaxFallbackMode` enum (novo) | SDD v9.0 | §5.1 — `API_OK / CACHE_HIT / FALLBACK_V7 / OFFLINE` |

---

# **13. Notas de Implementação (As-Built)**

> [!NOTE]
> **Ajustes Realizados durante a Codificação (Abril/2026)**
> Durante a execução da migração da `v8.0` para a `v9.0`, algumas simplificações arquiteturais e de tipagem foram adotadas para otimizar a performance da rota de auditoria síncrona:
>
> 1. **Otimização de DB (Payload Builder):** Em vez de executar buscas adicionais ao Prisma dentro de `buildSystaxPayload()`, o objeto `Document` hidratado (com `Client` e `Supplier` via `include`) obtido na rota `/api/documents/[id]/audit/route.ts` é repassado diretamente para a função. Isso economiza de 1 a 2 queries no PostgreSQL por auditoria de nota.
> 2. **Compatibilidade v7.0 Fallback:** O fallback da Engine Interna em `systax-integration.service.ts` utiliza `calculateTax()` com a tipagem da v7.0 (`type: "flat"`, `rate: 18`), abstraindo a complexidade original da interface `TaxFormula` para garantir que o sistema nunca falhe em contingência.
> 3. **UI Updates (`InternalAuditPanel`):** A interface exibe a taxonomia condicional da origem do cálculo (SYSTAX_API, SYSTAX_CACHE, ou FALLBACK_V7) diretamente no título do painel, garantindo que o usuário saiba exatamente de onde veio a referência e o respectivo *Fundamento Legal* sem precisar abrir logs ou abas adicionais.

---

| SDD v9.0 — Integração Tax-as-a-Service · Systax API · Contabilidade Cactos *"Conformidade tributária não é um ponto de chegada — é uma integração contínua."* |
| :---: |
