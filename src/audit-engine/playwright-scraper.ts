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

  /** Inicializa o browser conectando ao Browserless.io na nuvem ou local. */
  async init(): Promise<void> {
    if (this.browser) return;

    const browserlessToken = process.env.BROWSERLESS_TOKEN;

    if (browserlessToken) {
      this.browser = await chromium.connect({
        wsEndpoint: `wss://chrome.browserless.io/playwright?token=${browserlessToken}`,
      });
    } else {
      // Fallback para desenvolvimento local
      this.browser = await chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--single-process',
        ],
      });
    }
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
