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
  // Common metadata
  clientId:    string;
  documentId:  string;
  fiscalType:  'NFE' | 'NFSE';
  modelo?:      '55' | '65' | '39' | string;
  tpNF?:       number; // 0=Inbound, 1=Outbound
  dataEmissao: Date;

  // NFE Specific (Monetary values in BigInt centavos)
  valorMercadoria?: bigint; // vProd
  valorIpi?:        bigint; // IPI total
  icmsXml?:         bigint; // vICMS
  freteValor?:      bigint; // vFrete
  valorSeguro?:     bigint; // vSeg
  valorOutro?:      bigint; // vOutro
  valorDesconto?:   bigint; // vDesc

  // NFSE Specific
  valorServico?:    bigint; // vServ
  issXml?:          bigint; // vISS
  issAliquotaBps?:  bigint; // bps (500 = 5%)
  issRetido?:       boolean;
  vPisRetido?:      bigint;
  vCofinsRetido?:   bigint;
  vCsllRetido?:     bigint;
  vIrRetido?:       bigint;
  vInssRetido?:     bigint;

  // Product data (NFE)
  ncm?:       string; // 8 dígitos
  cest?:     string; // 7 dígitos
  cstOrigem?: string; // '0' nacional | '4' importado

  // Operation data
  ufOrigem:    string; // UF do emitente
  ufDestino:   string; // UF do destinatário
  cfop?:       string;

  // Destination client data
  regimeTributario: 'SIMPLES_NACIONAL' | 'REGIME_NORMAL' | 'MEI';
  finalidadeCompra: 'REVENDA' | 'USO_CONSUMO' | 'ATIVO_FIXO';
  hipoteseSimples?: 1 | 2 | 3;
  aliquotaSimplesBps?: bigint; // For Scenario 3 (e.g. 486n = 4.86%)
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
  mvaNaoAjustada?: boolean; // If true, skip MVA adjustment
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

  // --- NFSe Specific (Retentions) ---
  vIssRetido?:         bigint;
  vPisRetido?:         bigint;
  vCofinsRetido?:      bigint;
  vCsllRetido?:        bigint;
  vIrRetido?:          bigint;
  vInssRetido?:        bigint;
}

// ─── Dispatcher Types ─────────────────────────────────────────────────────────

/**
 * @since v3.4 — Fiscal Dispatcher Scenario Types
 * Identifies the fiscal scenario for a given document, driving
 * which engine path will be used for calculation.
 */
export type ScenarioType =
  | 'ST'                  // Substituição Tributária
  | 'DIFAL'               // DIFAL interstate (destino consumo/uso)
  | 'ANTECIPACAO_PARCIAL' // Antecipação Parcial (hipótese 2)
  | 'DIFAL_SIMPLES'       // DIFAL for Simples Nacional (destino = final consumer)
  | 'ISS'                 // NFS-e — ISS calculation
  | 'INTERNAL'            // Internal operation (same UF) — not the Despachante's primary case
  | 'OUTBOUND'            // Outbound (tpNF=1) — no inbound tax due
  | 'NEEDS_REVIEW';       // Low confidence score — human review required

