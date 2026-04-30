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
