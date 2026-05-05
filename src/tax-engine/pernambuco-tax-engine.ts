/**
 * @since v11.0 — PernambucoTaxEngine
 * ICMS calculation engine specialized in RICMS-PE (Decreto 44.650/2017).
 *
 * Supports:
 *   - ICMS Normal (with optional base reduction and PRODEPE credit)
 *   - ICMS-ST (with adjusted MVA for interstate operations)
 *   - Cesta Básica (base reduction 33.33%)
 *   - PRODEPE (presumed credit up to 75%)
 *   - FCP (Fundo de Combate à Pobreza)
 *
 * All arithmetic uses BigInt — zero floating-point on financial values.
 * MVA Ajustada uses BPS² precision (10^8) to avoid integer truncation.
 *
 * Base Legal: RICMS-PE · Resolução do Senado 13/2012 · Lei PRODEPE
 */
import { prisma }           from '@/lib/db';
import { resolveTaxRule }   from './tax-rule.repository';
import {
  BPS_DIVISOR,
  RECOVERY_THRESHOLD,
  TaxEngineInput,
  TaxEngineOutput,
  roundBpsToHalfUp,
} from './types';

// Alíquotas interestaduais padrão (Resolução Senado 22/1989 + Res. 13/2012)
// Importados (CST 4x): always 4% (Res. 13/2012)
const ALIQ_IMPORTADOS_BPS = 400n; // 4%

const ALIQ_INTERESTADUAL: Record<string, bigint> = {
  // Sul/Centro-Oeste → Nordeste: 7%
  SP: 700n, MG: 700n, RJ: 700n, SC: 700n,
  RS: 700n, PR: 700n, GO: 700n, MS: 700n,
  MT: 700n, DF: 700n,
  // Mesmo nível (NE/N/CO): 12%
  PE: 1200n, BA: 1200n, CE: 1200n, MA: 1200n,
  PI: 1200n, RN: 1200n, PB: 1200n, AL: 1200n,
  SE: 1200n, AM: 1200n, PA: 1200n, TO: 1200n,
  AP: 1200n, RR: 1200n, RO: 1200n, AC: 1200n,
  ES: 700n,
};

export class PernambucoTaxEngine {
  /**
   * Main entry point — routes to ST or Normal calculation.
   * Loads client benefits (PRODEPE, Cesta Básica) from DB if present.
   */
  static async calculate(input: TaxEngineInput): Promise<TaxEngineOutput> {
    const warnings: string[] = [];

    // Resolve applicable tax rule at emission date
    const rule = await resolveTaxRule(input.ncm, input.ufDestino, input.dataEmissao);

    if (rule.source === 'MODAL_DEFAULT') {
      const modalPercent = Number(rule.aliquotaInterna) / 100;
      warnings.push(`NCM ${input.ncm} não possui regra específica — aplicada alíquota modal ${modalPercent.toFixed(1).replace('.', ',')}%.`);
    }

    // Load active client benefits (use pre-fetched if available)
    const benefits = input.benefits ?? await PernambucoTaxEngine.loadClientBenefits(input.clientId);

    // Route: Substituição Tributária vs Normal
    if (rule.isSubstTrib && input.ufOrigem !== 'PE') {
      // ST only applies on interstate operations entering PE
      return PernambucoTaxEngine.calcSubstTrib(input, rule, benefits, warnings);
    }

    return PernambucoTaxEngine.calcNormal(input, rule, benefits, warnings);
  }

  // ── ICMS Normal ────────────────────────────────────────────────────────────

  private static async calcNormal(
    input:    TaxEngineInput,
    rule:     Awaited<ReturnType<typeof resolveTaxRule>>,
    benefits: string[],
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    const baseCalculo = input.valorMercadoria;

    // Cesta Básica — reduce base by reducaoBase bps
    let novaBaseCalculo = baseCalculo;
    if (rule.reducaoBase > 0n) {
      const reducao     = roundBpsToHalfUp(baseCalculo * rule.reducaoBase, BPS_DIVISOR);
      novaBaseCalculo   = baseCalculo - reducao;
      warnings.push(`Cesta Básica: base reduzida de ${baseCalculo} para ${novaBaseCalculo} centavos.`);
    }

    // ICMS before PRODEPE
    let icmsCalculado = roundBpsToHalfUp(novaBaseCalculo * rule.aliquotaInterna, BPS_DIVISOR);

    // FCP
    const icmsFcp = roundBpsToHalfUp(novaBaseCalculo * rule.aliquotaFcp, BPS_DIVISOR);

    // PRODEPE — presumed credit (reduces ICMS payable)
    let creditoPresumido: bigint | undefined;
    if (benefits.includes('PRODEPE')) {
      const prodepePercentual = await PernambucoTaxEngine.getProdepePercentual(input.clientId);
      creditoPresumido        = roundBpsToHalfUp(icmsCalculado * prodepePercentual, BPS_DIVISOR);
      icmsCalculado           = icmsCalculado > creditoPresumido
        ? icmsCalculado - creditoPresumido
        : 0n;
      warnings.push(`PRODEPE aplicado: crédito presumido de ${creditoPresumido} centavos (${prodepePercentual}bps).`);
    }

    const divergencia         = icmsCalculado - input.icmsXml;
    const divergenciaAbsoluta = PernambucoTaxEngine.absDiff(icmsCalculado, input.icmsXml);
    const divergenciaFavoravel = input.icmsXml > icmsCalculado;
    const recoveryOpportunity  = divergenciaFavoravel && divergenciaAbsoluta > RECOVERY_THRESHOLD;

    return {
      ruleResolved:      rule,
      baseCalculo,
      novaBaseCalculo,
      icmsCalculado,
      icmsFcp,
      creditoPresumido,
      icmsXml:           input.icmsXml,
      divergencia,
      divergenciaAbsoluta,
      divergenciaFavoravel,
      recoveryOpportunity,
      warnings,
      calculatedAt:      new Date(),
    };
  }

  // ── ICMS-ST (Substituição Tributária) ─────────────────────────────────────

  /**
   * Calculates ICMS-ST for interstate operations entering PE.
   *
   * Formulas (RICMS-PE §4.4):
   *   MVA_Ajustada = [(1 + MVA_Original) × (1 - α_inter) / (1 - α_intra)] − 1
   *   Base_ST      = (valorMercadoria + valorIpi + freteValor) × (1 + MVA_Ajustada)
   *   ICMS_proprio = valorMercadoria × α_inter
   *   ICMS_ST      = (Base_ST × α_intra) − ICMS_proprio
   */
  private static async calcSubstTrib(
    input:    TaxEngineInput,
    rule:     Awaited<ReturnType<typeof resolveTaxRule>>,
    benefits: string[],
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    // 1. Interestadual rate (considers importados CST 4x)
    const aliquotaInter = input.cstOrigem.startsWith('4')
      ? ALIQ_IMPORTADOS_BPS
      : PernambucoTaxEngine.resolveAliquotaInterestadual(input.ufOrigem);

    // 2. MVA Ajustada
    const mvaOriginal = rule.mvaOriginal ?? 0n;
    const mvaAjustada = PernambucoTaxEngine.calcMvaAjustada(
      mvaOriginal,
      aliquotaInter,
      rule.aliquotaInterna,
    );

    // 3. ST base: (valorMercadoria + IPI + frete) × (1 + MVA_Ajustada)
    const valorComIpi = input.valorMercadoria + input.valorIpi + input.freteValor;
    const baseSt      = roundBpsToHalfUp(
      valorComIpi * (BPS_DIVISOR + mvaAjustada),
      BPS_DIVISOR,
    );

    // 4. ICMS próprio (NF de origem)
    const icmsNf = roundBpsToHalfUp(input.valorMercadoria * aliquotaInter, BPS_DIVISOR);

    // 5. ICMS-ST = (Base ST × α_intra) − ICMS_NF
    const icmsStBruto = roundBpsToHalfUp(baseSt * rule.aliquotaInterna, BPS_DIVISOR);
    const icmsSt      = icmsStBruto > icmsNf ? icmsStBruto - icmsNf : 0n;

    // 6. FCP on ST base
    const icmsFcp = roundBpsToHalfUp(baseSt * rule.aliquotaFcp, BPS_DIVISOR);

    // 7. Total ICMS payable by substituted = icmsSt
    const icmsCalculado       = icmsSt;
    const divergencia         = icmsCalculado - input.icmsXml;
    const divergenciaAbsoluta = PernambucoTaxEngine.absDiff(icmsCalculado, input.icmsXml);
    const divergenciaFavoravel = input.icmsXml > icmsCalculado;
    const recoveryOpportunity  = divergenciaFavoravel && divergenciaAbsoluta > RECOVERY_THRESHOLD;

    return {
      ruleResolved:       rule,
      baseCalculo:        valorComIpi,
      novaBaseCalculo:    baseSt,
      icmsCalculado,
      icmsFcp,
      icmsStCalculado:    icmsSt,
      mvaAplicada:        mvaAjustada,
      icmsXml:            input.icmsXml,
      divergencia,
      divergenciaAbsoluta,
      divergenciaFavoravel,
      recoveryOpportunity,
      warnings,
      calculatedAt:       new Date(),
    };
  }

  // ── MVA Ajustada ──────────────────────────────────────────────────────────

  /**
   * Adjusted MVA formula (RICMS-PE for interstate operations):
   *
   *   MVA_Ajustada = [(1 + MVA_Original) × (1 - α_inter) / (1 - α_intra)] − 1
   *
   * Implementation uses BPS² (10^8) to preserve precision during BigInt division.
   */
  static calcMvaAjustada(
    mvaOriginalBps:   bigint,
    aliquotaInterBps: bigint,
    aliquotaIntraBps: bigint,
  ): bigint {
    const BPS2 = BPS_DIVISOR * BPS_DIVISOR; // 10^8

    // (1 + MVA_Original) in BPS² — e.g. 1.50 = 150_000_000n
    const umMaisOriginal = (BPS_DIVISOR + mvaOriginalBps) * BPS_DIVISOR;
    // (1 - α_inter) in BPS — e.g. 1 - 0.07 = 0.93 → 9300n
    const umMenosInter   = BPS_DIVISOR - aliquotaInterBps;
    // (1 - α_intra) in BPS — e.g. 1 - 0.205 = 0.795 → 7950n
    const umMenosIntra   = BPS_DIVISOR - aliquotaIntraBps;

    if (umMenosIntra === 0n) {
      throw new Error('[PernambucoTaxEngine] Alíquota intra = 100%: inválida para MVA Ajustada.');
    }

    // [(1 + MVA_Original) × (1 - α_inter)] in BPS²
    const numerador = umMaisOriginal * umMenosInter;
    // Divide by (1 - α_intra) and scale back to BPS
    const resultado = numerador / (umMenosIntra * BPS_DIVISOR);

    // Subtract 1 (in BPS = 10000n) to get MVA Ajustada in BPS
    return resultado > BPS_DIVISOR ? resultado - BPS_DIVISOR : 0n;
  }

  // ── DB Helpers ────────────────────────────────────────────────────────────

  private static async loadClientBenefits(clientId: string): Promise<string[]> {
    const now     = new Date();
    const benefits = await prisma.clientTaxBenefit.findMany({
      where: {
        clientId,
        activatedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      },
      include: { benefit: { select: { tipo: true } } },
    });
    return benefits.map(b => b.benefit.tipo);
  }

  private static async getProdepePercentual(clientId: string): Promise<bigint> {
    const b = await prisma.clientTaxBenefit.findFirst({
      where:   { clientId, benefit: { tipo: 'PRODEPE' } },
      include: { benefit: { select: { percentual: true } } },
    });
    return BigInt(b?.benefit.percentual ?? 7500); // default 75%
  }

  // ── Pure Helpers ─────────────────────────────────────────────────────────

  private static resolveAliquotaInterestadual(ufOrigem: string): bigint {
    return ALIQ_INTERESTADUAL[ufOrigem] ?? 700n; // fallback 7%
  }

  private static absDiff(a: bigint, b: bigint): bigint {
    return a > b ? a - b : b - a;
  }
}
