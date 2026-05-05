/**
 * @since v11.0 — CactosTaxEngine Types
 * TypeScript interfaces and constants for the proprietary tax calculation engine.
 * All financial values use BigInt in centavos — no floating-point arithmetic.
 *
 * Base Legal: RICMS-PE (Decreto 44.650/2017) · Portaria SF nº 188/2023
 */

// ─── Constants ────────────────────────────────────────────────────────────────

/** BPS divisor: 10000 = 100% in basis points */
export const BPS_DIVISOR = 10_000n;

/** Minimum divergence to flag as needs contestation (R$ 100,00) */
export const CONTESTATION_THRESHOLD = 10_000n;

/** Minimum divergence to flag as recovery opportunity (R$ 100,00) */
export const RECOVERY_THRESHOLD = 10_000n;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Rounds (value / divisor) using half-up rounding, safe for BigInt.
 * Used everywhere a percentage (bps) is applied to an amount.
 *
 * @example roundBpsToHalfUp(1000n * 2050n, 10_000n) // => 205n (R$ 2,05)
 */
export function roundBpsToHalfUp(value: bigint, divisor: bigint): bigint {
  const half = divisor / 2n;
  if (value >= 0n) {
    return (value + half) / divisor;
  }
  return (value - half) / divisor;
}

// ─── Input ────────────────────────────────────────────────────────────────────

/**
 * Input for CactosTaxEngine.calculate().
 * All monetary values are in centavos (BigInt) — sourced from parseNFeXML() v6.0.
 */
export interface TaxEngineInput {
  // Monetary values from XML (BigInt centavos via toCentavos() — v6.0 §2.3)
  valorMercadoria: bigint; // total dos produtos (vProd)
  valorIpi:        bigint; // IPI total da nota
  icmsXml:         bigint; // vICMS declarado na NF (para comparação)
  freteValor:      bigint; // frete incluso na BC do ST

  // Product data
  ncm:       string; // 8 dígitos
  cest?:     string; // 7 dígitos
  cstOrigem: string; // '0' nacional | '4' importado

  // Operation data
  ufOrigem:    string; // UF do emitente
  ufDestino:   string; // UF do destinatário (PE para o motor PE)
  cfop:        string;
  /** Critical: ensures retroactive auditing uses the rule valid at emission date */
  dataEmissao: Date;

  // Destination client data
  regimeTributario: 'SIMPLES_NACIONAL' | 'NORMAL' | 'MEI';
  hipoteseSimples?: 1 | 2 | 3;
  clientId:    string; // to query ClientTaxBenefit
  documentId:  string;
  /** Optimization: pre-fetched benefits (e.g. ['PRODEPE']) to avoid N+1 queries in batch */
  benefits?:   string[];
}

// ─── Rule Resolution ─────────────────────────────────────────────────────────

/** Source of the resolved tax rule — indicates which NCM level was matched */
export type TaxRuleSource = 'NCM_EXACT' | 'NCM_PREFIX' | 'MODAL_DEFAULT';

/** Resolved tax rule after hierarchical lookup */
export interface TaxRuleResolved {
  source:          TaxRuleSource;
  ncm:             string;
  aliquotaInterna: bigint; // bps
  aliquotaFcp:     bigint; // bps
  mvaOriginal?:    bigint; // bps
  isSubstTrib:     boolean;
  reducaoBase:     bigint; // bps
  beneficioTipo?:  string;
  decretoNumero?:  string;
  validFrom:       Date;
}

// ─── Output ───────────────────────────────────────────────────────────────────

/** Full output from CactosTaxEngine.calculate() */
export interface TaxEngineOutput {
  // Rule that was applied
  ruleResolved: TaxRuleResolved;

  // Calculated values (BigInt centavos)
  baseCalculo:      bigint; // Base before gross-up
  novaBaseCalculo:  bigint; // After gross-up / MVA
  icmsCalculado:    bigint; // ICMS that should appear on the invoice
  icmsFcp:          bigint; // FCP calculated
  icmsStCalculado?: bigint; // ICMS-ST if substituted product
  mvaAplicada?:     bigint; // MVA Ajustada in bps (if interstate)
  creditoPresumido?: bigint; // PRODEPE credit applied (if any)

  // Audit fields
  icmsXml:              bigint;  // Declared value in NF (for comparison)
  divergencia:          bigint;  // icmsCalculado - icmsXml (Positive = Underpaid | Negative = Overpaid)
  divergenciaAbsoluta:  bigint;  // |icmsCalculado - icmsXml|
  divergenciaFavoravel: boolean; // true if ICMS_XML > ICMS_Engine (recovery opportunity)
  recoveryOpportunity:  boolean; // divergenciaFavoravel && divergenciaAbsoluta > RECOVERY_THRESHOLD

  // Metadata
  warnings:    string[];
  calculatedAt: Date;
}
