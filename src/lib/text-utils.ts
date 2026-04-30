/**
 * Mede a largura de uma string com a fonte atual via Canvas 2D.
 * Retorna largura em pixels (float).
 */
function measureText(text: string, font: string): number {
  if (typeof window === "undefined") return text.length * 8; // Fallback para SSR
  const canvas = document.createElement('canvas');
  const ctx    = canvas.getContext('2d');
  if (!ctx) return text.length * 8;
  ctx.font     = font;
  return ctx.measureText(text).width;
}

/**
 * Aplica middle-ellipsis a uma string para caber em maxWidth pixels.
 *
 * @param text      String original (ex: nome do arquivo)
 * @param maxWidth  Largura disponível em pixels
 * @param font      String CSS font (ex: "14px Inter")
 * @param tailChars Qtd. de chars a preservar no fim (padrão: 12)
 * @returns         String truncada com "…" no meio ou original se couber
 */
export function middleEllipsis(
  text: string,
  maxWidth: number,
  font: string,
  tailChars = 12,
): string {
  const ELLIPSIS = '…';

  // Se o texto já cabe, retorna sem modificação
  if (measureText(text, font) <= maxWidth) return text;

  const tail = text.slice(-tailChars);

  // Bisseção para encontrar o ponto de corte ótimo
  let lo = 0;
  let hi = text.length - tailChars;

  while (lo < hi - 1) {
    const mid       = Math.floor((lo + hi) / 2);
    const candidate = text.slice(0, mid) + ELLIPSIS + tail;
    if (measureText(candidate, font) <= maxWidth) lo = mid;
    else hi = mid;
  }

  return text.slice(0, lo) + ELLIPSIS + tail;
}
