Sistema de Gestão Documental

**SOFTWARE DESIGN DOCUMENT**

| v8.0 — Módulo de Auditoria Externa & Contestação · Econet Integration · Playwright Scraper Engine |
| :---: |

| Versão | 8.0 — Validação de Divergências Fiscais e Automação de Scraping |
| :---- | :---- |
| **Consolida** | SDD v2.0 (DB) + v3.0 (Design) + v4.0 (Storage) + v5.0 (Inteligência) + v6.0 (XML Parser) + v7.0 (Engine de Cálculo) |
| **Depende de** | SDD v6.0 (`extra_metadata`) + v7.0 (`applyTaxEngine()`) |
| **Status** | Pronto para Implementação |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2026 |
| **Base Legal** | LC 87/1996 (Lei Kandir), LC 123/2006, Portarias SEFAZ/PE, IN RFB — Layout NFe 4.00 |

*"A tecnologia valida o que o papel omite."*

> [!WARNING]
> **Aviso de Atualização Arquitetural (v9.0)**
> A abordagem de automação via scraping (Playwright/Econet) detalhada no módulo v8.0 provou-se frágil devido a mudanças frequentes na estrutura das páginas web (DOM). Por isso, **a parte de extração de alíquotas (Scraper Engine) foi oficialmente descontinuada e substituída pela Integração TaaS via API da Systax (v9.0)**.
> 
> No entanto, os conceitos de Workflow de Contestação (`ContestationDraft`), componentes visuais (`InternalAuditPanel`) e filas de processamento (`audit_jobs`) definidos neste documento permanecem ativos e fundamentais para a arquitetura atual, sendo agora retroalimentados pelos dados precisos da Systax. Para a arquitetura de extração, consulte o documento `v9_Integracao_Tax_as_a_Service.md`.

---

# **1. Visão Geral & Escopo da v8.0**

## **1.1 Objetivo**

A SDD v8.0 especifica o **Módulo de Auditoria Externa e Contestação** do Sistema Cactos. Esta versão fecha o ciclo documental iniciado com o upload do XML (v6.0) e o cálculo tributário (v7.0), introduzindo a **validação cruzada** entre o valor de ICMS destacado na Nota Fiscal e o valor calculado pelo motor interno, utilizando dados externos do portal **Econet** como fonte de verdade das alíquotas vigentes.

O módulo responde a uma necessidade prática da contabilidade: identificar automaticamente cobranças indevidas de ICMS em compras interestaduais e gerar subsídios técnicos para **contestação administrativa junto ao fornecedor ou ao fisco**.

## **1.2 Problema que Esta Versão Resolve**

Sem este módulo, o contador precisa: (1) calcular manualmente o ICMS correto via planilha, (2) comparar com o XML da NF, (3) pesquisar a alíquota vigente no Econet para confirmar, e (4) redigir a carta de contestação. Esse processo leva de 20 a 40 minutos por nota. A v8.0 reduz esse fluxo a **menos de 60 segundos**, com rastreabilidade completa e evidência documentada.

## **1.3 Novas Entidades da v8.0**

| Entidade / Objeto | Tipo | Finalidade |
| :---- | :---- | :---- |
| `PlaywrightScraperService` | Service Class | Gerencia o ciclo de vida do browser headless e executa navegação no Econet |
| `EconetResult` | TypeScript Interface | Tipagem do retorno do scraper (alíquotas, benefícios, vigências) |
| `AuditResult` | TypeScript Interface | Resultado consolidado da auditoria: divergência, status e recomendação |
| `scrapeEconetData()` | Service Function | Navega no Econet e extrai dados fiscais por NCM + UF |
| `calcDivergencia()` | Service Function | Compara valor XML com valor Engine v7.0 em BigInt (centavos) |
| `buildAuditResult()` | Orchestrator Function | Orquestra scraper + engine + comparação e produz `AuditResult` |
| `audit_jobs` | Nova Tabela | Fila de auditoria assíncrona com retry, análoga a `xml_parse_jobs` (v6.0) |
| `contestation_drafts` | Nova Tabela | Rascunhos de contestação gerados automaticamente pelo sistema |
| `AuditPanelModal` | UI Component | Extensão do `ExtractionReviewModal` (v6.0) com painel de auditoria lado a lado |
| `ContestationDraftModal` | UI Component | Modal de revisão e exportação da carta de contestação |
| `selected_uf` | Nova Coluna | UF selecionada pelo usuário para direcionar o cálculo |
| `calculated_icms_centavos` | Nova Coluna | ICMS recalculado pela Engine v7.0 (BigInt centavos) |
| `divergence_value_centavos` | Nova Coluna | Diferença absoluta entre XML e Engine (BigInt centavos) |
| `needs_contestation` | Nova Coluna | Flag booleana: divergência > R$ 100,00 |
| `audit_status` | Nova Coluna ENUM | `pending / running / ok / divergent / error / scrape_failed` |

## **1.4 Compatibilidade com Versões Anteriores**

- **Zero breaking changes:** todas as adições são novas tabelas, colunas nullable ou componentes novos.
- `applyTaxEngine()` da v7.0 é consumida sem modificação como motor de recálculo.
- `toCentavos()` da v6.0 §2.3 é reutilizada para normalização de valores externos.
- `logAudit()` da v4.0 §6.1 é reutilizada com novos valores de `action` definidos em §6.2.
- `ExtractionReviewModal` da v6.0 §5.2 é **estendida**, não substituída.

---

# **2. Arquitetura do Módulo de Auditoria**

## **2.1 Diagrama de Componentes**

```
  ┌────────────────────────────────────────────────────────────────┐
  │                 MÓDULO DE AUDITORIA v8.0                       │
  └────────────────────────────────────────────────────────────────┘

  [v6.0 extra_metadata]   [v7.0 applyTaxEngine()]   [Econet Portal]
         │                         │                       │
         ▼                         ▼                       ▼
  ┌─────────────┐         ┌────────────────┐    ┌──────────────────┐
  │ Valor ICMS  │         │ Valor ICMS     │    │ PlaywrightScraper │
  │ da NF (XML) │         │ Recalculado    │    │ Service           │
  │ BigInt cent.│         │ BigInt cent.   │    │ (headless)        │
  └──────┬──────┘         └───────┬────────┘    └────────┬─────────┘
         │                        │                      │
         └────────────┬───────────┘                      │
                      │                                  │
                      ▼                                  ▼
              ┌───────────────┐                 ┌────────────────┐
              │calcDivergencia│◄────────────────│  EconetResult  │
              └───────┬────────┘                └────────────────┘
                      │
                      ▼
              ┌────────────────────┐
              │ buildAuditResult() │
              │ ● Status           │
              │ ● Δ centavos       │
              │ ● Recomendação     │
              └───────┬────────────┘
                      │
            ┌─────────┴──────────┐
            ▼                    ▼
    ┌───────────────┐   ┌─────────────────────┐
    │ audit_jobs    │   │ contestation_drafts  │
    │ (persistência)│   │ (rascunho automático)│
    └───────────────┘   └──────────────────────┘
                                 │
                                 ▼
                    ┌────────────────────────┐
                    │  AuditPanelModal (UI)  │
                    │  ContestationDraftModal│
                    └────────────────────────┘
```

## **2.2 Fluxo de Operação Completo**

O fluxo abaixo descreve o ciclo completo desde o gatilho do usuário até a geração da contestação:

```
  1. [Usuário] Upload do XML → v6.0 extrai extra_metadata
  2. [Sistema] ExtractionReviewModal exibe dados extraídos
  3. [Usuário] Seleciona UF de referência no Dropdown
  4. [Sistema] Enfileira job em audit_jobs (status: 'pending')
  5. [Background] PlaywrightScraperService
       → Abre Econet (headless: true)
       → Consulta NCM + UF selecionada
       → Retorna EconetResult (alíquotas vigentes)
  6. [Background] buildTaxEngineInput() adapter (v7.0 §7.1)
       → Substitui alíquotas pelo EconetResult
       → Executa applyTaxEngine() → TaxEngineOutput
  7. [Background] calcDivergencia()
       → Δ = |icms_xml - icms_calculado|
       → Se Δ > 10_000n (R$ 100,00): needs_contestation = true
  8. [Background] buildAuditResult()
       → Persiste em documents (colunas v8.0)
       → Se needs_contestation: gera rascunho em contestation_drafts
       → logAudit(AUDIT_COMPLETED)
  9. [Frontend] AuditPanelModal atualiza via polling/SSE
 10. [Usuário] Revisa divergência e decide: contestar ou aceitar
```

---

# **3. Playwright Scraper Engine**

## **3.1 Especificação Técnica**

O Playwright for Node.js é utilizado para automação headless de consultas **públicas** no portal Econet. A biblioteca foi selecionada por: suporte nativo a Chromium/Firefox/WebKit; interceptação de requisições de rede para otimização; espera automática por elementos (auto-wait), superior ao Puppeteer; e integração direta com o ecossistema Node.js/TypeScript já utilizado no projeto.

```bash
# Instalação — fixar versão para reprodutibilidade:
npm install playwright@1.44.0 --save-exact
npx playwright install chromium --with-deps
```

**⚠ ATENÇÃO DE PRODUÇÃO**
O browser deve sempre ser inicializado com `headless: true`. Em ambientes Docker e servidores sem display server (como Vercel, Railway, Render), a ausência desta flag causará erro imediato. As flags adicionais listadas em §3.3 são igualmente obrigatórias para containers.

## **3.2 Interface de Retorno do Scraper**

```typescript
// src/audit-engine/types.ts

export interface EconetResult {
  ncm:               string;
  uf:                string;
  aliquotaInterna:   bigint;    // basis points (ex: 2050n = 20,5%)
  aliquotaInterest:  bigint;    // basis points
  mvaVigente?:       bigint;    // MVA em bps, se disponível
  beneficioFiscal?:  string;    // Descrição do benefício/redução vigente
  fundamentoLegal?:  string;    // Ex: "Decreto 54.008/2023 art. 3º"
  vigenciaInicio?:   Date;
  vigenciaFim?:      Date;
  scraped_at:        Date;
  scraper_version:   string;    // "8.0.0"
}

export type AuditStatus =
  | 'pending'
  | 'running'
  | 'ok'
  | 'divergent'
  | 'error'
  | 'scrape_failed';

export interface AuditResult {
  documentId:           string;
  status:               AuditStatus;
  icmsXml:              bigint;   // Valor destacado na NF
  icmsCalculado:        bigint;   // Valor pela Engine v7.0 + Econet
  divergenciaCentavos:  bigint;   // |icmsCalculado - icmsXml|
  needsContestation:    boolean;  // divergencia > R$ 100,00
  econetData?:          EconetResult;
  contestationDraftId?: string;   // UUID do rascunho gerado
  warnings:             string[];
  auditedAt:            Date;
}
```

## **3.3 Implementação do Scraper**

```typescript
// src/audit-engine/playwright-scraper.ts

import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { EconetResult } from './types';
import { ECONET_SELECTORS } from './selectors.config';
import { safeInnerText } from './selector-health';
import { parsePercentToBps, sleep, ScraperError } from './utils';

const ECONET_BASE_URL    = 'https://www.econeteditora.com.br/novo/';
const ELEMENT_TIMEOUT_MS = 15_000;
const MAX_SCRAPE_RETRIES = 3;

export class PlaywrightScraperService {
  private browser: Browser | null = null;

  /** Inicializa o browser uma vez e reutiliza via pool de contextos. */
  async init(): Promise<void> {
    if (this.browser) return;
    this.browser = await chromium.launch({
      headless: true,   // OBRIGATÓRIO em produção
      args: [
        '--no-sandbox',            // Necessário em Docker/CI
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage', // Evita crash em /dev/shm pequeno
        '--disable-gpu',
        '--single-process',
      ],
    });
  }

  async destroy(): Promise<void> {
    await this.browser?.close();
    this.browser = null;
  }

  async scrapeEconetData(ncm: string, uf: string): Promise<EconetResult> {
    if (!this.browser) await this.init();

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_SCRAPE_RETRIES; attempt++) {
      const context: BrowserContext = await this.browser!.newContext({
        userAgent:  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        locale:     'pt-BR',
        timezoneId: 'America/Recife',
      });
      const page: Page = await context.newPage();

      try {
        // Bloquear assets desnecessários para performance
        await page.route('**/*.{png,jpg,gif,woff,woff2}', r => r.abort());

        await page.goto(ECONET_BASE_URL, {
          waitUntil: 'domcontentloaded',
          timeout:   ELEMENT_TIMEOUT_MS,
        });

        await page.fill(ECONET_SELECTORS.ncmInput, ncm,
          { timeout: ELEMENT_TIMEOUT_MS });
        await page.selectOption(ECONET_SELECTORS.ufSelect, uf,
          { timeout: ELEMENT_TIMEOUT_MS });
        await page.click(ECONET_SELECTORS.btnConsultar,
          { timeout: ELEMENT_TIMEOUT_MS });

        await page.waitForSelector(ECONET_SELECTORS.resultContainer, {
          state:   'visible',
          timeout: ELEMENT_TIMEOUT_MS,
        });

        const aliquotaInternaStr  = await safeInnerText(page, 'aliquotaInterna');
        const aliquotaInterestStr = await safeInnerText(page, 'aliquotaInterest');
        const mvaStr              = await safeInnerText(page, 'mvaVigente');
        const beneficio           = await safeInnerText(page, 'beneficioFiscal');
        const fundamento          = await safeInnerText(page, 'fundamentoLegal');

        if (!aliquotaInternaStr) throw new ScraperError('aliquota-interna não encontrada');

        return {
          ncm,
          uf,
          aliquotaInterna:  parsePercentToBps(aliquotaInternaStr),
          aliquotaInterest: aliquotaInterestStr
            ? parsePercentToBps(aliquotaInterestStr)
            : 700n,   // fallback: 7% interestadual padrão
          mvaVigente:       mvaStr     ? parsePercentToBps(mvaStr) : undefined,
          beneficioFiscal:  beneficio  ?? undefined,
          fundamentoLegal:  fundamento ?? undefined,
          scraped_at:       new Date(),
          scraper_version:  '8.0.0',
        };

      } catch (err) {
        lastError = err as Error;
        if (attempt < MAX_SCRAPE_RETRIES) {
          await sleep(Math.pow(2, attempt) * 1_000); // backoff: 2s, 4s
        }
      } finally {
        await context.close().catch(() => undefined);
      }
    }

    throw new ScraperError(
      `Scraping falhou após ${MAX_SCRAPE_RETRIES} tentativas. ` +
      `Último erro: ${lastError?.message}`,
      { ncm, uf }
    );
  }
}
```

## **3.4 Resiliência a Mudanças de Seletores CSS**

O portal Econet pode alterar seus seletores CSS sem aviso. A estratégia adotada é o **mapeamento versionado com fallbacks**, centralizados em arquivo de configuração atualizável sem redesploy:

```typescript
// src/audit-engine/selectors.config.ts

export const ECONET_SELECTORS = {
  version:          '2024-v1',
  ncmInput:         '#input_ncm',
  ufSelect:         '#select_uf',
  btnConsultar:     '#btn_consultar',
  resultContainer:  '.resultado-consulta',
  aliquotaInterna:  '.aliquota-interna',
  aliquotaInterest: '.aliquota-interestadual',
  mvaVigente:       '.mva-vigente',
  beneficioFiscal:  '.beneficio-fiscal',
  fundamentoLegal:  '.fundamento-legal',
} as const;

/** Fallbacks por campo: mais específico → mais genérico */
export const SELECTOR_FALLBACKS: Record<string, string[]> = {
  aliquotaInterna: [
    '.aliquota-interna',
    '[data-field="aliquota_interna"]',
    'td:nth-child(3)',   // posição na tabela como último recurso
  ],
  aliquotaInterest: [
    '.aliquota-interestadual',
    '[data-field="aliquota_interestadual"]',
  ],
};
```

```typescript
// src/audit-engine/selector-health.ts

import { Page } from 'playwright';
import { ECONET_SELECTORS, SELECTOR_FALLBACKS } from './selectors.config';

/**
 * Tenta extrair texto com seletor primário; percorre fallbacks se falhar.
 * Emite alerta no log se seletor principal não funcionar.
 */
export async function safeInnerText(
  page:      Page,
  field:     keyof typeof ECONET_SELECTORS,
  timeoutMs = 5_000,
): Promise<string | null> {
  const primary = ECONET_SELECTORS[field] as string;

  try {
    return await page.innerText(primary, { timeout: timeoutMs });
  } catch {
    const fallbacks = SELECTOR_FALLBACKS[field] ?? [];
    for (const fallback of fallbacks) {
      try {
        const value = await page.innerText(fallback, { timeout: 2_000 });
        console.warn(
          `[ScraperHealthAlert] Seletor "${primary}" falhou. ` +
          `Usando fallback "${fallback}". Verificar atualização do portal Econet.`
        );
        return value;
      } catch { continue; }
    }
    return null;
  }
}
```

---

# **4. Motor de Comparação e Auditoria**

## **4.1 Cálculo da Divergência (BigInt)**

A divergência é calculada exclusivamente em centavos `BigInt`, garantindo precisão total e compatibilidade com a política de aritmética da v6.0 §2.3 e v7.0 §4.1.

$$
\Delta_{\text{imposto}} = \left| \text{ICMS}_{\text{Calculado}} - \text{ICMS}_{\text{XML}} \right|
$$

```typescript
// src/audit-engine/compare.ts

import { TaxEngineOutput } from '@/tax-engine/types';
import { AuditResult, EconetResult } from './types';

/** Limiar de contestação: R$ 100,00 = 10.000 centavos */
const CONTESTATION_THRESHOLD = 10_000n;

export function calcDivergencia(
  icmsXml:      bigint,
  engineOutput: TaxEngineOutput,
  econetData:   EconetResult,
  documentId:   string,
): AuditResult {
  const icmsCalculado = engineOutput.icmsDestino;
  const divergencia   = icmsCalculado > icmsXml
    ? icmsCalculado - icmsXml
    : icmsXml - icmsCalculado;

  const needsContestation = divergencia > CONTESTATION_THRESHOLD;

  const status: AuditResult['status'] = needsContestation ? 'divergent' : 'ok';

  return {
    documentId,
    status,
    icmsXml,
    icmsCalculado,
    divergenciaCentavos: divergencia,
    needsContestation,
    econetData,
    warnings:   engineOutput.warnings,
    auditedAt:  new Date(),
  };
}
```

## **4.2 Regras de Negócio — Tabela de Decisão**

| Condição | `audit_status` | `needs_contestation` | Ação do Sistema |
| :---- | :---- | :---- | :---- |
| Δ = R$ 0,00 | `ok` | `false` | Badge verde "Conforme" no dashboard |
| Δ ≤ R$ 100,00 | `ok` | `false` | Exibe diferença em cinza — divergência irrelevante |
| R$ 100,00 < Δ ≤ R$ 500,00 | `divergent` | `true` | Banner laranja + gera rascunho de contestação |
| Δ > R$ 500,00 | `divergent` | `true` | Banner vermelho + rascunho + notificação push |
| Scraper falhou (3 tentativas) | `scrape_failed` | `false` | Banner amarelo + opção de cálculo manual |
| Engine v7.0 retornou warning | `divergent` | Calculado | Exibe warnings do motor no painel lateral |

## **4.3 Orquestrador — `buildAuditResult()`**

```typescript
// src/audit-engine/orchestrator.ts

import { PlaywrightScraperService, ScraperError } from './playwright-scraper';
import { scraperCircuitBreaker } from './circuit-breaker';
import { calcDivergencia } from './compare';
import { buildTaxEngineInput } from '@/tax-engine/adapters/from-extra-metadata';
import { applyTaxEngine } from '@/tax-engine';
import { persistAuditResult } from './persist';
import { generateContestationDraft } from './contestation';
import { logAudit } from '@/lib/audit';
import { db } from '@/lib/db';
import { AuditResult } from './types';

const scraperService = new PlaywrightScraperService();

export async function buildAuditResult(
  documentId: string,
  selectedUf: string,
): Promise<AuditResult> {

  await db.auditJob.update({
    where: { documentId },
    data:  { status: 'running', startedAt: new Date() },
  });

  const document = await db.document.findUniqueOrThrow({
    where:  { id: documentId },
    select: { extraMetadata: true, clientId: true },
  });

  const meta   = document.extraMetadata as Record<string, unknown>;
  const icmsXml = BigInt(meta.icms_origem_centavos as number);

  // ── Scraping com circuit breaker ─────────────────────────────────
  let econetData;
  if (!scraperCircuitBreaker.canRequest()) {
    return buildScrapeFailedResult(documentId, icmsXml, 'circuit_breaker_open');
  }

  try {
    const ncm = (meta.ncms_detectados as string[])[0] ?? '';
    econetData = await scraperService.scrapeEconetData(ncm, selectedUf);
    scraperCircuitBreaker.recordSuccess();
  } catch (err) {
    scraperCircuitBreaker.recordFailure();
    if (err instanceof ScraperError) {
      await db.auditJob.update({
        where: { documentId },
        data:  { status: 'scrape_failed', lastError: err.message },
      });
      await logAudit({
        action: 'SYSTEM_ERROR', userId: SYSTEM_USER_ID, documentId,
        details: { event: 'ECONET_SCRAPE_FAILED', error: err.message },
      });
      return buildScrapeFailedResult(documentId, icmsXml, err.message);
    }
    throw err;
  }

  // ── Recalcular via Engine v7.0 com alíquotas do Econet ───────────
  const engineInput = await buildTaxEngineInput(meta as any, documentId, document.clientId, {
    aliquotaInterna:       econetData.aliquotaInterna,
    aliquotaInterestadual: econetData.aliquotaInterest,
    mvaAplicada:           econetData.mvaVigente ?? 0n,
  });
  const engineOutput = applyTaxEngine(engineInput);

  // ── Calcular divergência, persistir, gerar rascunho ──────────────
  const auditResult = calcDivergencia(icmsXml, engineOutput, econetData, documentId);
  await persistAuditResult(auditResult, selectedUf);

  if (auditResult.needsContestation) {
    const draft = await generateContestationDraft(auditResult, meta);
    auditResult.contestationDraftId = draft.id;
  }

  await logAudit({
    action: 'SYSTEM_UPDATE', userId: SYSTEM_USER_ID, documentId,
    details: {
      event:             'AUDIT_COMPLETED',
      audit_status:       auditResult.status,
      divergencia_reais:  Number(auditResult.divergenciaCentavos) / 100,
      needs_contestation: auditResult.needsContestation,
    },
  });

  return auditResult;
}

function buildScrapeFailedResult(
  documentId: string,
  icmsXml:    bigint,
  reason:     string,
): AuditResult {
  return {
    documentId,
    status:              'scrape_failed',
    icmsXml,
    icmsCalculado:       0n,
    divergenciaCentavos: 0n,
    needsContestation:   false,
    warnings:            [`scrape_failed: ${reason}`],
    auditedAt:           new Date(),
  };
}
```

---

# **5. Geração Automática de Contestação**

## **5.1 Estrutura e Template da Carta**

```typescript
// src/audit-engine/contestation.ts

export async function generateContestationDraft(
  audit: AuditResult,
  meta:  Record<string, unknown>,
) {
  const chave     = meta.nfe_access_key as string;
  const emitente  = meta.emitente_cnpj  as string;
  const dhEmi     = meta.emissao_at     as string;
  const fundamento = audit.econetData?.fundamentoLegal
    ?? 'LC 87/1996 e legislação estadual vigente';

  const texto = `
CONTESTAÇÃO TÉCNICA DE ICMS — NOTA FISCAL ELETRÔNICA

Prezados,

Manifestamos formalmente nossa discordância quanto ao valor de ICMS
destacado na Nota Fiscal Eletrônica abaixo identificada, com fundamento
na legislação tributária vigente.

DADOS DA OPERAÇÃO
  Emitente (CNPJ):       ${emitente}
  Chave de Acesso NF-e:  ${chave}
  Data de Emissão:       ${dhEmi}
  Estado de Destino:     ${audit.econetData?.uf ?? 'PE'}

DIVERGÊNCIA IDENTIFICADA
  Valor de ICMS na NF:        ${centavosToReais(audit.icmsXml)}
  Valor de ICMS correto:       ${centavosToReais(audit.icmsCalculado)}
  Diferença apurada:           ${centavosToReais(audit.divergenciaCentavos)}

FUNDAMENTO LEGAL
  ${fundamento}

Solicitamos a emissão de nota fiscal complementar ou carta de correção
para regularização da divergência apontada, no prazo de 5 (cinco) dias úteis.

Atenciosamente,
[Assinatura do Responsável Contábil]
  `.trim();

  return db.contestationDraft.create({
    data: {
      documentId:      audit.documentId,
      icmsDestacado:   audit.icmsXml,
      icmsCorreto:     audit.icmsCalculado,
      divergencia:     audit.divergenciaCentavos,
      fundamentoLegal: fundamento,
      textoRascunho:   texto,
      status:          'draft',
    },
  });
}
```

## **5.2 Ciclo de Vida do Rascunho**

```
  draft  →  sent  →  accepted
                  →  rejected
```

O contador pode transicionar o status manualmente via `ContestationDraftModal`. Cada transição gera um evento `DOCUMENT_UPDATED` em `audit_logs`.

---

# **6. Fila de Auditoria Assíncrona (`audit_jobs`)**

## **6.1 Estados e Fluxo**

```
  pending → running → ok
                   → divergent
                   → error        (attempt < 3 → agenda retry com backoff)
                   → scrape_failed
```

A fila é processada por um **cron job** com intervalo de 30 segundos. Cada job tem timeout de 3 minutos; após esse prazo sem `completed_at`, o scheduler reinicia com `attempt++`. Máximo de 3 tentativas.

## **6.2 Auditoria de Eventos**

| Evento | `action` | Conteúdo do `details` (JSONB) |
| :---- | :---- | :---- |
| Auditoria enfileirada | `SYSTEM_UPDATE` | `{ event: AUDIT_QUEUED, document_id, selected_uf }` |
| Scraping concluído | `SYSTEM_UPDATE` | `{ event: ECONET_SCRAPED, ncm, uf, aliquota_interna_bps }` |
| Scraping falhou | `SYSTEM_ERROR` | `{ event: ECONET_SCRAPE_FAILED, attempt, error_msg }` |
| Circuit breaker aberto | `SYSTEM_ERROR` | `{ event: CIRCUIT_BREAKER_OPEN, failures, blocked_until }` |
| Seletor CSS desatualizado | `SYSTEM_ERROR` | `{ event: SELECTOR_HEALTH_ALERT, selector, fallback_used }` |
| Auditoria concluída | `SYSTEM_UPDATE` | `{ event: AUDIT_COMPLETED, status, divergencia_reais, needs_contestation }` |
| Contestação gerada | `DOCUMENT_CREATED` | `{ event: CONTESTATION_DRAFT_CREATED, draft_id, divergencia_reais }` |
| Contestação enviada | `DOCUMENT_UPDATED` | `{ event: CONTESTATION_SENT, draft_id, sent_at }` |

---

# **7. UI e Experiência do Usuário**

## **7.1 `AuditPanelModal` — Extensão do `ExtractionReviewModal`**

O modal existente da v6.0 recebe uma segunda aba **"Auditoria"** que se torna ativa automaticamente após a conclusão do job. O layout exibe a comparação lado a lado:

```
  ┌─────────────────────────────────────────────────────────┐
  │  AuditPanelModal — Auditoria de ICMS                    │
  ├─────────────────────────────────────────────────────────┤
  │  [Aba: Dados da NF]    [Aba: Auditoria ←]               │
  ├─────────────────────────────────────────────────────────┤
  │                                                         │
  │  UF de Referência: [ Pernambuco (PE) ▼ ]  [Recalcular] │
  │                                                         │
  │  ┌─────────────────────┐  ┌─────────────────────────┐  │
  │  │   Valor na NF       │  │   Cálculo Cactos        │  │
  │  │   (XML Original)    │  │   (Base: Econet)        │  │
  │  │                     │  │                         │  │
  │  │   R$ 3.080,00       │  │   R$ 7.471,70           │  │
  │  │   (ICMS Origem 7%)  │  │   (Antecip. Parcial     │  │
  │  │                     │  │    Motor v7.0)          │  │
  │  └─────────────────────┘  └─────────────────────────┘  │
  │                                                         │
  │  Diferença Apurada:  R$ 4.391,70            [?]        │
  │                                                         │
  │  ┌─────────────────────────────────────────────────┐   │
  │  │ ⚠️  DIVERGÊNCIA IDENTIFICADA                    │   │
  │  │  O valor calculado difere em R$ 4.391,70 do     │   │
  │  │  valor na NF. Recomendamos iniciar contestação. │   │
  │  │                          [Ver Rascunho]          │   │
  │  └─────────────────────────────────────────────────┘   │
  │                                                         │
  │  Fonte: Econet · NCM 8415.81.00 · PE · 24/04/2026      │
  │  Fundamento: Decreto PE nº 54.008/2023 art. 3º         │
  │                                                         │
  │         [Aceitar Valor NF]   [Iniciar Contestação]     │
  └─────────────────────────────────────────────────────────┘
```

## **7.2 Estados Visuais do Banner**

| Estado | Cor (token) | Ícone | Texto do Banner |
| :---- | :---- | :---- | :---- |
| Auditando... | `gray-400` | ⏳ | "Verificando alíquotas no Econet..." |
| Conforme (Δ = 0) | `green-600` | ✅ | "Valores conferidos. Nenhuma divergência identificada." |
| Divergência irrelevante (Δ ≤ R$100) | `blue-500` | ℹ️ | "Divergência de R$ X,XX (abaixo do limiar de contestação)." |
| Divergência relevante (Δ > R$100) | `orange-600` | ⚠️ | "Divergência de R$ X,XX identificada. Recomendamos contestação." |
| Divergência crítica (Δ > R$500) | `red-600` | 🚨 | "Divergência crítica de R$ X,XX. Contestação fortemente recomendada." |
| Scraping falhou | `yellow-500` | ⚡ | "Não foi possível consultar o Econet. Calcular com alíquotas manuais?" |

## **7.3 `ContestationDraftModal`**

Modal aberto ao clicar em "Ver Rascunho" ou "Iniciar Contestação", contendo: texto editável da carta pré-preenchida; campos editáveis de nome do responsável, data e observações; e os botões **Copiar Texto**, **Exportar PDF** e **Marcar como Enviada**.

---

# **8. Resiliência — Circuit Breaker**

Para evitar sobrecarga do Econet em falhas em cascata, o sistema implementa um circuit breaker com três estados:

```
  CLOSED (normal)  →  5 falhas em 10 min  →  OPEN (bloqueado 30 min)
                                                     │
                                              após 30 min
                                                     ▼
                                            HALF-OPEN (1 teste)
                                            → sucesso → CLOSED
                                            → falha   → OPEN (reset timer)
```

```typescript
// src/audit-engine/circuit-breaker.ts

export class ScraperCircuitBreaker {
  private failures    = 0;
  private lastFailure = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  private readonly FAILURE_THRESHOLD = 5;
  private readonly TIMEOUT_MS        = 30 * 60 * 1_000;
  private readonly WINDOW_MS         = 10 * 60 * 1_000;

  canRequest(): boolean {
    const now = Date.now();
    if (this.state === 'OPEN') {
      if (now - this.lastFailure > this.TIMEOUT_MS) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state    = 'CLOSED';
  }

  recordFailure(): void {
    this.failures++;
    this.lastFailure = Date.now();
    if (this.failures >= this.FAILURE_THRESHOLD) this.state = 'OPEN';
  }
}

export const scraperCircuitBreaker = new ScraperCircuitBreaker();
```

---

# **9. Tratamento de Erros — Tabela de Cenários**

| Cenário | Condição de Detecção | Comportamento | Log |
| :---- | :---- | :---- | :---- |
| Econet indisponível | `goto()` timeout após 15s | `scrape_failed`; banner amarelo com cálculo manual | `SYSTEM_ERROR + ECONET_SCRAPE_FAILED` |
| Seletor CSS quebrado | `innerText()` retorna null no primário | Tentar fallbacks; se todos falharem: `scrape_failed` + alerta | `SYSTEM_ERROR + SELECTOR_HEALTH_ALERT` |
| NCM não encontrado | Página de resultado vazia | Prosseguir sem MVA + warning no output | `SYSTEM_UPDATE + ncm_sem_resultado` |
| Alíquota extraída inválida | `parsePercentToBps()` lança erro | `scrape_failed`; informar contador para revisão manual | `SYSTEM_ERROR + raw_value` |
| Engine v7.0 antecipação negativa | `valorDifal < 0n` | Auditoria com warning; não gerar contestação automática | `SYSTEM_UPDATE + engine_warning` |
| Circuit breaker aberto | `canRequest()` retorna `false` | Retornar `scrape_failed` imediato; informar contador | `SYSTEM_ERROR + circuit_breaker_open` |
| Job timeout (> 3 min) | `startedAt + 3min` sem `completedAt` | Scheduler reinicia; `attempt++`; máx 3x | `SYSTEM_ERROR + job_timeout` |

---

# **10. Atualização do Schema Prisma (v8.0)**

## **10.1 Cronograma de Migrations**

| # | Arquivo | Conteúdo | Depende de |
| :---- | :---- | :---- | :---- |
| 017 | `add_audit_columns_to_documents.sql` | `ALTER documents ADD COLUMN selected_uf VARCHAR(2), calculated_icms_centavos BIGINT, divergence_value_centavos BIGINT, needs_contestation BOOLEAN DEFAULT false, audit_status VARCHAR(20) DEFAULT 'pending'` | v6.0 documents |
| 018 | `create_audit_jobs.sql` | Tabela `audit_jobs`: `id UUID PK, document_id FK, status, attempt SMALLINT, last_error TEXT, started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, scheduled_at TIMESTAMPTZ, created_at TIMESTAMPTZ`; índice `idx_audit_jobs_pending` | 017 |
| 019 | `create_contestation_drafts.sql` | Tabela `contestation_drafts`: `id UUID PK, document_id FK, client_id FK, icms_destacado BIGINT, icms_correto BIGINT, divergencia BIGINT, fundamento_legal TEXT, texto_rascunho TEXT, status VARCHAR(20), created_at, updated_at`; índice `idx_contestation_by_client` | 017 |
| 020 | `add_audit_action_values.sql` | Adicionar `ECONET_SCRAPED`, `AUDIT_COMPLETED`, `CONTESTATION_DRAFT_CREATED`, `CONTESTATION_SENT` ao enum/log de `audit_logs` | v2.0 audit_logs |

## **10.2 Extensões ao Schema Prisma**

```prisma
// prisma/schema.prisma — Extensão v8.0

model Document {
  // ... campos v6.0 + v7.0 (intocados) ...

  // NOVO v8.0
  selectedUf          String?  @db.VarChar(2) @map("selected_uf")
  calculatedIcms      BigInt?  @map("calculated_icms_centavos")
  divergenceValue     BigInt?  @map("divergence_value_centavos")
  needsContestation   Boolean  @default(false) @map("needs_contestation")
  auditStatus         String   @default("pending") @db.VarChar(20) @map("audit_status")

  auditJobs           AuditJob[]
  contestationDrafts  ContestationDraft[]

  @@map("documents")
}

model AuditJob {
  id           String    @id @default(uuid()) @db.Uuid
  documentId   String    @db.Uuid @map("document_id")
  status       String    @default("pending") @db.VarChar(20)
  attempt      Int       @default(0) @db.SmallInt
  lastError    String?   @db.Text @map("last_error")
  startedAt    DateTime? @map("started_at") @db.Timestamptz
  completedAt  DateTime? @map("completed_at") @db.Timestamptz
  scheduledAt  DateTime  @default(now()) @map("scheduled_at") @db.Timestamptz
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz

  document     Document  @relation(fields: [documentId], references: [id], onDelete: Cascade)

  @@index([status, scheduledAt], name: "idx_audit_jobs_pending")
  @@map("audit_jobs")
}

model ContestationDraft {
  id              String   @id @default(uuid()) @db.Uuid
  documentId      String   @db.Uuid @map("document_id")
  clientId        String   @db.Uuid @map("client_id")
  icmsDestacado   BigInt   @map("icms_destacado_centavos")
  icmsCorreto     BigInt   @map("icms_correto_centavos")
  divergencia     BigInt   @map("divergencia_centavos")
  fundamentoLegal String   @db.Text @map("fundamento_legal")
  textoRascunho   String   @db.Text @map("texto_rascunho")
  status          String   @default("draft") @db.VarChar(20)
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz

  document        Document @relation(fields: [documentId], references: [id], onDelete: Cascade)

  @@index([clientId, status], name: "idx_contestation_by_client")
  @@map("contestation_drafts")
}
```

---

# **11. Diagrama de Fluxo Completo — v6.0 → v7.0 → v8.0**

```
  ┌──────────────────────────────────────────────────────────────┐
  │        FLUXO COMPLETO: INGESTÃO → CÁLCULO → AUDITORIA        │
  └──────────────────────────────────────────────────────────────┘

  [Upload XML]
       │
  ┌────▼──────────────────────┐
  │  v6.0 — XML Parser Engine │  parseNFeXML() + toCentavos()
  │  extra_metadata populado  │
  └────┬──────────────────────┘
       │
  ┌────▼──────────────────────┐
  │  v7.0 — Tax Engine        │  applyTaxEngine()
  │  calculation_sheets draft │
  └────┬──────────────────────┘
       │
  ┌────▼──────────────────────────────────────────────────────┐
  │  v8.0 — Audit Engine                                       │
  │                                                            │
  │  [Usuário seleciona UF]                                    │
  │        │                                                   │
  │  circuit_breaker.canRequest()?                             │
  │  NÃO → scrape_failed imediato                              │
  │  SIM ↓                                                     │
  │  audit_jobs (pending → running)                            │
  │        │                                                   │
  │  PlaywrightScraperService (headless: true)                 │
  │    → Econet: NCM + UF → EconetResult                       │
  │    → Falhou? → recordFailure() → scrape_failed             │
  │    → OK?    → recordSuccess() → continua                   │
  │        │                                                   │
  │  applyTaxEngine() com alíquotas do Econet                  │
  │        │                                                   │
  │  calcDivergencia(): Δ = |Engine - XML|                    │
  │        │                                                   │
  │  Δ ≤ R$100 → status=ok  → badge verde                     │
  │  Δ > R$100 → status=divergent                              │
  │            → generateContestationDraft()                   │
  │            → banner laranja/vermelho                       │
  │        │                                                   │
  │  persistAuditResult() + logAudit(AUDIT_COMPLETED)          │
  └─────────────────────────────────────────────────────────────┘
       │
  [Contador → AuditPanelModal]
       │
  [Contestar] → ContestationDraftModal → Exportar PDF / Enviar
  [Aceitar]   → audit_status = 'ok'
```

---

# **12. Checklist de Implementação v8.0**

| | Tarefa | Responsável | Seção |
| :---- | :---- | :---- | :---- |
| ☐ | Instalar `playwright@1.44.0`; rodar `npx playwright install chromium --with-deps` | Backend | §3.1 |
| ☐ | Criar `src/audit-engine/types.ts` com `EconetResult`, `AuditResult`, `AuditStatus` | Backend | §3.2 |
| ☐ | Implementar `PlaywrightScraperService` com `init()`, `destroy()` e pool de contextos | Backend | §3.3 |
| ☐ | Implementar `parsePercentToBps()` com validação de limites | Backend | §3.3 |
| ☐ | Criar `selectors.config.ts` com seletores versionados e fallbacks por campo | Backend | §3.4 |
| ☐ | Implementar `safeInnerText()` com fallback automático e log de health | Backend | §3.4 |
| ☐ | Implementar `calcDivergencia()` em BigInt com limiar `10_000n` | Backend | §4.1 |
| ☐ | Implementar `buildAuditResult()` com circuit breaker integrado | Backend | §4.3 |
| ☐ | Implementar `ScraperCircuitBreaker` (5 falhas em 10 min → bloqueio 30 min) | Backend | §8 |
| ☐ | Implementar `generateContestationDraft()` com template de carta técnica | Backend | §5.1 |
| ☐ | Executar migration 017 (colunas de auditoria em `documents`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 018 (tabela `audit_jobs`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 019 (tabela `contestation_drafts`) | Backend/DBA | §10.1 |
| ☐ | Executar migration 020 (novos valores de `action` em `audit_logs`) | Backend/DBA | §10.1 |
| ☐ | Estender `ExtractionReviewModal` com aba "Auditoria" e dropdown de UF | Frontend | §7.1 |
| ☐ | Implementar os 6 estados visuais do banner (§7.2) | Frontend | §7.2 |
| ☐ | Criar `ContestationDraftModal` com editor, exportação PDF e ciclo de status | Frontend | §7.3 |
| ☐ | Implementar polling/SSE no `AuditPanelModal` para atualização em tempo real | Frontend | §7.1 |
| ☐ | Testes unitários: `parsePercentToBps()`, `calcDivergencia()`, `buildContestationText()` | QA | §4.1 |
| ☐ | Testes de integração: mock do Playwright simulando respostas do Econet | QA | §3.3 |
| ☐ | Teste de resiliência: seletor CSS quebrado → verificar fallback ativo | QA | §3.4 |
| ☐ | Teste de circuit breaker: 5 falhas → verificar bloqueio; 30 min → verificar reabertura | QA | §8 |
| ☐ | Teste E2E: Upload XML → seleção UF → scraping → divergência → rascunho gerado | QA | §2.2 |
| ☐ | Configurar `headless: true` e flags Docker no ambiente de produção/CI | DevOps | §3.3 |
| ☐ | Configurar cron job para processar `audit_jobs` pendentes (intervalo: 30s) | DevOps | §6.1 |

---

# **13. Mapa de Referências Cruzadas (v2.0 → v8.0)**

| Elemento v8.0 | Versão de Origem | Referência |
| :---- | :---- | :---- |
| `users`, `clients`, `audit_logs` | SDD v2.0 | v2 §3.1 — sem breaking changes |
| `logAudit()` | SDD v4.0 | v4 §6.1 — reutilizada com novos eventos §6.2 |
| `ExtractionReviewModal` | SDD v6.0 | v6 §5.2 — estendida com aba "Auditoria" |
| `xml_parse_jobs` (padrão de fila) | SDD v6.0 | v6 §7.2 — `audit_jobs` segue o mesmo padrão |
| `toCentavos()` | SDD v6.0 | v6 §2.3 — reutilizada para normalização |
| `extra_metadata` (entrada) | SDD v5.0 + v6.0 | v5 §4.3 + v6 §2.2 — fonte do `icmsXml` |
| `applyTaxEngine()` | SDD v7.0 | v7 §6 — recalcula ICMS com alíquotas do Econet |
| `buildTaxEngineInput()` | SDD v7.0 | v7 §7.1 — adapter reutilizado com override de alíquotas |
| `TaxEngineOutput.icmsDestino` | SDD v7.0 | v7 §2.1 — `icmsCalculado` da auditoria |
| `PlaywrightScraperService` (novo) | SDD v8.0 | §3.3 — engine de scraping headless |
| `EconetResult` (novo) | SDD v8.0 | §3.2 — tipagem do retorno do scraper |
| `AuditResult` (novo) | SDD v8.0 | §3.2 — resultado consolidado da auditoria |
| `calcDivergencia()` (novo) | SDD v8.0 | §4.1 — comparação BigInt com limiar |
| `buildAuditResult()` (novo) | SDD v8.0 | §4.3 — orquestrador principal |
| `ScraperCircuitBreaker` (novo) | SDD v8.0 | §8 — resiliência a falhas do Econet |
| `generateContestationDraft()` (novo) | SDD v8.0 | §5.1 — carta técnica automática |
| `audit_jobs` (novo) | SDD v8.0 | §6.1 — fila assíncrona com retry |
| `contestation_drafts` (novo) | SDD v8.0 | §5.1 — persistência dos rascunhos |
| `AuditPanelModal` (novo) | SDD v8.0 | §7.1 — extensão do ExtractionReviewModal |
| `ContestationDraftModal` (novo) | SDD v8.0 | §7.3 — editor e exportação da contestação |

---

| SDD v8.0 — Módulo de Auditoria Externa & Contestação · Contabilidade Cactos *"A tecnologia valida o que o papel omite."* |
| :---: |
