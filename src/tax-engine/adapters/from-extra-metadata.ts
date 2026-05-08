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
  if (value === 'REGIME_NORMAL' || value === 'NORMAL') return 'REGIME_NORMAL';
  return 'REGIME_NORMAL';
}

function toFinalidade(value: unknown): TaxEngineInput['finalidadeCompra'] {
  if (value === 'REVENDA' || value === 'USO_CONSUMO' || value === 'ATIVO_FIXO') return value;
  return 'REVENDA'; // Default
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
 *   valor_seguro_centavos     — number or string
 *   valor_outro_centavos      — number or string
 *   valor_desconto_centavos   — number or string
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
    fiscalType?: 'NFE' | 'NFSE' | string;
    modelo?:     string | null;
    tpNF?:       number | null;
    totalValue?: bigint | null;
    vIpi?: bigint | null;
    vIcms?: bigint | null;
    bcIcms?: bigint | null;
    vIcmsSt?: bigint | null;
    vIss?: bigint | null;
    vIssRetido?: bigint | null;
    issAliquota?: bigint | null;
    vPisRetido?: bigint | null;
    vCofinsRetido?: bigint | null;
    vCsllRetido?: bigint | null;
    vIrRetido?: bigint | null;
    vInssRetido?: bigint | null;
  },
  overrides?: Partial<Pick<TaxEngineInput, 'regimeTributario' | 'finalidadeCompra' | 'hipoteseSimples' | 'ufDestino' | 'benefits' | 'aliquotaSimplesBps'>>,
): Promise<TaxEngineInput> {
  const ncm     = toStr(meta.ncm, '00000000');
  const uf_dest = toStr(meta.uf_destinatario, 'PE');
  const fiscalType = (documentData?.fiscalType === 'NFSE' ? 'NFSE' : 'NFE') as 'NFE' | 'NFSE';

  return {
    // Common
    clientId,
    documentId,
    fiscalType,
    modelo:          documentData?.modelo ?? toStr(meta.modelo || meta.mod),
    tpNF:            documentData?.tpNF ?? (meta.tpNF !== undefined ? Number(meta.tpNF) : undefined),
    dataEmissao:     toDate(meta.emissao_at),
    ufOrigem:        toStr(meta.uf_emitente, 'SP'),
    ufDestino:       overrides?.ufDestino ?? uf_dest,
    regimeTributario: overrides?.regimeTributario ?? toRegime(meta.regime_tributario),
    finalidadeCompra: overrides?.finalidadeCompra ?? toFinalidade(meta.finalidade_compra),
    hipoteseSimples:  overrides?.hipoteseSimples  ?? toHipotese(meta.hipotese_simples),
    aliquotaSimplesBps: overrides?.aliquotaSimplesBps ?? toCentavos(meta.aliquota_simples_bps),
    benefits:         overrides?.benefits,
    cfop:             toStr(meta.cfop),

    // NFE Monetary
    valorMercadoria: documentData?.totalValue ?? toCentavos(meta.valor_mercadoria_centavos ?? meta.valorTotal ?? meta.vProd),
    valorIpi:        documentData?.vIpi ?? toCentavos(meta.valor_ipi_centavos ?? meta.valorIpi ?? meta.vIpi),
    icmsXml:         documentData?.vIcms ?? toCentavos(meta.icms_origem_centavos ?? meta.valorIcms ?? meta.vIcms),
    freteValor:      toCentavos(meta.valor_frete_centavos ?? meta.vFrete),
    valorSeguro:     toCentavos(meta.valor_seguro_centavos ?? meta.vSeg),
    valorOutro:      toCentavos(meta.valor_outro_centavos ?? meta.vOutro),
    valorDesconto:   toCentavos(meta.valor_desconto_centavos ?? meta.vDesc),

    // NFSE Specific
    valorServico:    documentData?.totalValue ?? toCentavos(meta.valor_servico_centavos),
    issXml:          documentData?.vIss ?? toCentavos(meta.iss_xml_centavos),
    issAliquotaBps:  documentData?.issAliquota ?? toCentavos(meta.iss_aliquota_bps),
    issRetido:       (documentData?.vIssRetido ?? toCentavos(meta.v_iss_retido_centavos)) > 0n,
    vPisRetido:      documentData?.vPisRetido ?? toCentavos(meta.v_pis_retido_centavos),
    vCofinsRetido:   documentData?.vCofinsRetido ?? toCentavos(meta.v_cofins_retido_centavos),
    vCsllRetido:     documentData?.vCsllRetido ?? toCentavos(meta.v_csll_retido_centavos),
    vIrRetido:       documentData?.vIrRetido ?? toCentavos(meta.v_ir_retido_centavos),
    vInssRetido:     documentData?.vInssRetido ?? toCentavos(meta.v_inss_retido_centavos),

    // Product (NFE)
    ncm,
    cest:            toStr(meta.cest) || undefined,
    cstOrigem:       toStr(meta.cst_origem, '0'),
  };
}
