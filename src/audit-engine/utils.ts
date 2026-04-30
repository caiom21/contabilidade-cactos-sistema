export class ScraperError extends Error {
  public metadata?: Record<string, any>;
  
  constructor(message: string, metadata?: Record<string, any>) {
    super(message);
    this.name = 'ScraperError';
    this.metadata = metadata;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Converte string de percentual (ex: "20,5%" ou "20.5") para basis points (BigInt).
 * 1% = 100 bps. Logo, 20.5% = 2050 bps.
 */
export function parsePercentToBps(value: string): bigint {
  if (!value) return 0n;
  
  // Limpar texto
  let clean = value.replace('%', '').trim();
  // Trocar vírgula por ponto
  clean = clean.replace(',', '.');
  
  const parsed = parseFloat(clean);
  if (isNaN(parsed)) {
    throw new ScraperError(`Valor percentual inválido: ${value}`);
  }
  
  // Multiplicar por 100 e arredondar para garantir precisão antes do BigInt
  return BigInt(Math.round(parsed * 100));
}
