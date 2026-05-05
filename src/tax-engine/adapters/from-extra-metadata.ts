/**
 * @since v11.0 — TaxEngine Adapter: extraMetadata → TaxEngineInput
 * Converts the JSON `extraMetadata` stored in the `documents` table
 * (populated by parseNFeXML v6.0) into a typed TaxEngineInput.
 *
 * Key decisions:
 *   - All monetary values arrive as integers (centavos) or float strings.
 *     We parse with Math.round → BigInt to avoid precision loss.
 *   - Missing fields are defaulted safely (0n, 'NORMAL', 'PE', etc.)
 *   - dataEmissao falls back to createdAt if not in metadata.
 */
import { TaxEngineInput } from '../types';

/**
 * Safely converts a metadata value to BigInt centavos.
 * Accepts: number (centavos int), string (float BRL), or undefined.
 */
function toCentavos(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.round(value));
  if (typeof value === 'string') {
    // Handle both "1234" (centavos) and "12.34" (BRL float)
    const f = parseFloat(value);
    if (!isNaN(f)) {
      // Heuristic: if value contains a decimal point, treat as BRL
      return value.includes('.') ? BigInt(Math.round(f * 100)) : BigInt(Math.round(f));
    }
  }
  return 0n;
}

function toDate(value: unknown, fallback = new Date()): Date {
  if (value instanceof Date && !isNaN(value.getTime())) return value;
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!isNaN(d.getTime())) return d;
  }
  return fallback;
}

function toStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function toRegime(value: unknown): TaxEngineInput['regimeTributario'] {
  if (value === 'SIMPLES_NACIONAL' || value === 'MEI') return value;
  return 'NORMAL';
}

function toHipotese(value: unknown): 1 | 2 | 3 | undefined {
  if (value === 1 || value === 2 || value === 3) return value;
  return undefined;
}

/**
 * Builds TaxEngineInput from the Document's extraMetadata JSON.
 *
 * Expected metadata keys (populated by parseNFeXML v6.0):
 *   ncm                       — string, 8 digits
 *   cest                      — string, 7 digits (optional)
 *   cst_origem                — string '0'|'4'
 *   icms_origem_centavos      — number (int centavos) or string
 *   valor_mercadoria_centavos — number or string
 *   valor_ipi_centavos        — number or string
 *   frete_centavos            — number or string
 *   uf_emitente               — string '2-char UF'
 *   uf_destinatario           — string '2-char UF' (defaults to 'PE')
 *   cfop                      — string
 *   emissao_at                — ISO date string
 */
export async function buildEngineInput(
  meta:       Record<string, unknown>,
  documentId: string,
  clientId:   string,
  documentData?: {
    totalValue?: bigint | null;
    vIpi?: bigint | null;
    vIcms?: bigint | null;
    bcIcms?: bigint | null;
    vIcmsSt?: bigint | null;
  },
  overrides?: Partial<Pick<TaxEngineInput, 'regimeTributario' | 'hipoteseSimples' | 'ufDestino' | 'benefits'>>,
): Promise<TaxEngineInput> {
  const ncm     = toStr(meta.ncm, '00000000');
  const uf_dest = toStr(meta.uf_destinatario, 'PE');
 
  return {
    // Monetary values (Prioritize dedicated BigInt columns, fallback to JSON parsing)
    valorMercadoria: documentData?.totalValue ?? toCentavos(meta.valor_mercadoria_centavos ?? meta.valorTotal),
    valorIpi:        documentData?.vIpi ?? toCentavos(meta.valor_ipi_centavos ?? meta.valorIpi),
    icmsXml:         documentData?.vIcms ?? toCentavos(meta.icms_origem_centavos ?? meta.valorIcms),
    freteValor:      toCentavos(meta.frete_centavos), // Currently not migrated to dedicated column
 
    // Product
    ncm:       ncm,
    cest:      toStr(meta.cest) || undefined,
    cstOrigem: toStr(meta.cst_origem, '0'),
 
    // Operation
    ufOrigem:    toStr(meta.uf_emitente, 'SP'),
    ufDestino:   overrides?.ufDestino ?? uf_dest,
    cfop:        toStr(meta.cfop),
    dataEmissao: toDate(meta.emissao_at),
 
    // Client
    regimeTributario: overrides?.regimeTributario ?? toRegime(meta.regime_tributario),
    hipoteseSimples:  overrides?.hipoteseSimples  ?? toHipotese(meta.hipotese_simples),
    clientId,
    documentId,
    benefits:         overrides?.benefits,
  };
}
