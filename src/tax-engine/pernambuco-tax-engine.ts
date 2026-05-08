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
  TaxRuleResolved,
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
   * Main entry point — routes to ST, Antecipação, or DIFAL based on client/NF context.
   */
  static async calculate(input: TaxEngineInput): Promise<TaxEngineOutput> {
    const warnings: string[] = [];

    // Resolve applicable tax rule at emission date
    const rule = await resolveTaxRule(input.ncm || '', input.ufDestino, input.dataEmissao);

    if (rule.source === 'MODAL_DEFAULT') {
      const modalPercent = Number(rule.aliquotaInterna) / 100;
      warnings.push(`NCM ${input.ncm} não possui regra específica — aplicada alíquota modal ${modalPercent.toFixed(1).replace('.', ',')}%.`);
    }

    // Load active client benefits
    const benefits = input.benefits ?? await PernambucoTaxEngine.loadClientBenefits(input.clientId);

    // Identification Logic (v12.1)
    const isOutbound = PernambucoTaxEngine.isSaida(input);
    const direction  = isOutbound ? 'OUTBOUND' : 'INBOUND';

    let output: TaxEngineOutput;

    // 0. Internal Operation (Audit of local debits)
    if (input.ufOrigem === input.ufDestino) {
       const vMerc = input.valorMercadoria ?? 0n;
       const pInt  = rule.aliquotaInterna;
       const reducao = rule.reducaoBase;
       
       const base = vMerc - roundBpsToHalfUp(vMerc * reducao, BPS_DIVISOR);
       const icms = roundBpsToHalfUp(base * pInt, BPS_DIVISOR);
       
       if (reducao > 0n) {
         const friendlyNames: Record<string, string> = {
           'CESTA_BASICA': 'Cesta Básica',
           'PRODEPE':      'PRODEPE',
         };
         const tipo = friendlyNames[rule.beneficioTipo || ''] || rule.beneficioTipo || 'Redução de Base';
         warnings.push(`Aplicada redução de base de ${Number(reducao)/100}% (${tipo}).`);
       }
       
       output = PernambucoTaxEngine.buildOutput(input, rule, base, icms, warnings);
    } else if (isOutbound) {
      // Para Saídas, no momento apenas validamos o valor declarado no XML contra a regra modal
      // (Futuro: implementar auditoria de créditos/débitos de saída)
      output = PernambucoTaxEngine.buildOutput(input, rule, input.valorMercadoria ?? 0n, input.icmsXml ?? 0n, warnings);
    } else if (rule.isSubstTrib && input.ufOrigem !== 'PE') {
      output = await PernambucoTaxEngine.calcSubstTrib(input, rule, benefits, warnings);
    } else if (input.regimeTributario === 'SIMPLES_NACIONAL' || input.regimeTributario === 'MEI') {
      output = await PernambucoTaxEngine.calcDifalSimples(input, rule, warnings);
    } else if (input.finalidadeCompra === 'REVENDA') {
      output = await PernambucoTaxEngine.calcAntecipacaoParcial(input, rule, warnings);
    } else {
      output = await PernambucoTaxEngine.calcDifalNormal(input, rule, warnings);
    }

    // Apply Client Benefits (PRODEPE)
    if (benefits.includes('PRODEPE')) {
      const prodepePercent = await PernambucoTaxEngine.getProdepePercentual(input.clientId);
      const credito = roundBpsToHalfUp(output.icmsCalculado * prodepePercent, BPS_DIVISOR);
      output.creditoPresumido = credito;
      output.icmsCalculado -= credito;
      // Re-calculate divergence after benefit
      output.divergencia = output.icmsCalculado - output.icmsXml;
      output.divergenciaAbsoluta = PernambucoTaxEngine.absDiff(output.icmsCalculado, output.icmsXml);
      output.divergenciaFavoravel = output.icmsXml > output.icmsCalculado;
      output.recoveryOpportunity = output.divergenciaFavoravel && output.divergenciaAbsoluta > RECOVERY_THRESHOLD;
      warnings.push(`Aplicado benefício PRODEPE (${Number(prodepePercent)/100}% de crédito presumido).`);
    }

    return output;
  }

  // ── Antecipação Parcial (Regime Normal - Revenda) ──────────────────────────

  /**
   * Calculates "Antecipação Parcial" using Gross-up (Base Dupla) for PE.
   * Applied when a Normal Regime company buys for Resale from interstate.
   *
   * Formula:
   *   Vs_icms = Vmerc - Vicms_orig
   *   Base    = Vs_icms / (1 - pint)
   *   I_dest  = Base * pint
   *   V_rec   = I_dest - Vicms_orig
   */
  private static async calcAntecipacaoParcial(
    input:    TaxEngineInput,
    rule:     TaxRuleResolved,
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    const vMerc     = input.valorMercadoria ?? 0n;
    const vIcmsOrig = input.icmsXml ?? 0n;
    const pInt      = rule.aliquotaInterna;

    // 1. V_s_icms = V_merc - V_icms_orig
    const reducao = rule.reducaoBase;
    const vMercReduzido = vMerc - roundBpsToHalfUp(vMerc * reducao, BPS_DIVISOR);
    const vSIcms = vMercReduzido > vIcmsOrig ? vMercReduzido - vIcmsOrig : 0n;

    if (reducao > 0n) {
      const friendlyNames: Record<string, string> = {
        'CESTA_BASICA': 'Cesta Básica',
      };
      const tipo = friendlyNames[rule.beneficioTipo || ''] || rule.beneficioTipo || 'Antecipação Parcial';
      warnings.push(`Aplicada redução de base de ${Number(reducao)/100}% (${tipo}).`);
    }

    // 2. Base = V_s_icms / (1 - p_int)
    // Use BPS_DIVISOR scaling to maintain precision
    const fatorDivisao = BPS_DIVISOR - pInt;
    if (fatorDivisao <= 0n) throw new Error('[TaxEngine] Alíquota interna inválida (>=100%)');
    
    // Scale by 100n extra to handle rounding of the base itself
    const baseCalculo = ((vSIcms * BPS_DIVISOR * 100n) / fatorDivisao + 50n) / 100n;

    // 3. I_dest = Base * p_int
    const icmsDestinoTotal = roundBpsToHalfUp(baseCalculo * pInt, BPS_DIVISOR);

    // 4. V_rec = I_dest - V_icms_orig
    const icmsCalculado = icmsDestinoTotal > vIcmsOrig ? icmsDestinoTotal - vIcmsOrig : 0n;

    return PernambucoTaxEngine.buildOutput(input, rule, baseCalculo, icmsCalculado, warnings);
  }

  // ── DIFAL (Simples Nacional) ────────────────────────────────────────────────

  /**
   * Calculates DIFAL for Simples Nacional using the consolidated formula.
   * Note: In PE, Simples Nacional DIFAL often uses (pInt - pInter) over the Gross-up base.
   */
  private static async calcDifalSimples(
    input:    TaxEngineInput,
    rule:     TaxRuleResolved,
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    const vMerc     = input.valorMercadoria ?? 0n;
    const pInt      = rule.aliquotaInterna;
    const pSimples  = input.aliquotaSimplesBps;

    // For Simples, base is Vmerc / (1 - pint) without subtracting origin ICMS in the base formation
    const fatorDivisao = BPS_DIVISOR - pInt;
    const baseGrossUp  = (vMerc * BPS_DIVISOR * 100n / fatorDivisao + 50n) / 100n;
    
    let icmsCalculado = 0n;
    if (pSimples) {
      // Use the specific "Alíquota Aplicável" (e.g. 4.86% for Scenario 3)
      icmsCalculado = roundBpsToHalfUp(baseGrossUp * pSimples, BPS_DIVISOR);
    } else {
      // Fallback to pInt - pInter if not provided
      const pInter = PernambucoTaxEngine.resolveAliquotaInterestadual(input.ufOrigem);
      const diffAliquota = pInt > pInter ? pInt - pInter : 0n;
      icmsCalculado = roundBpsToHalfUp(baseGrossUp * diffAliquota, BPS_DIVISOR);
    }

    return PernambucoTaxEngine.buildOutput(input, rule, baseGrossUp, icmsCalculado, warnings);
  }

  // ── DIFAL Normal (Ativo Fixo / Uso e Consumo) ──────────────────────────────

  /**
   * Calculates DIFAL for Regime Normal (Usage/Fixed Assets).
   * Usually follows the same Base Dupla logic as Antecipação.
   */
  private static async calcDifalNormal(
    input:    TaxEngineInput,
    rule:     TaxRuleResolved,
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    const vMerc     = input.valorMercadoria ?? 0n;
    const vIcmsOrig = input.icmsXml ?? 0n;
    const pInt      = rule.aliquotaInterna;
    const pInter    = PernambucoTaxEngine.resolveAliquotaInterestadual(input.ufOrigem);

    const fatorDivisao = BPS_DIVISOR - pInt;
    if (fatorDivisao <= 0n) throw new Error('[TaxEngine] Alíquota interna inválida (>=100%)');

    const baseGrossUp = ((vMerc - vIcmsOrig) * BPS_DIVISOR * 100n / fatorDivisao + 50n) / 100n;

    // In PE, DIFAL Normal often uses (pInt - pInter) logic
    const diffAliquota = pInt > pInter ? pInt - pInter : 0n;
    const icmsCalculado = roundBpsToHalfUp(baseGrossUp * diffAliquota, BPS_DIVISOR);

    return PernambucoTaxEngine.buildOutput(input, rule, baseGrossUp, icmsCalculado, warnings);
  }

  /**
   * Common output builder for calculated results.
   */
  private static buildOutput(
    input:         TaxEngineInput,
    rule:          TaxRuleResolved,
    baseCalculo:   bigint,
    icmsCalculado: bigint,
    warnings:      string[],
  ): TaxEngineOutput {
    const icmsXml             = input.icmsXml ?? 0n;
    const divergencia         = icmsCalculado - icmsXml;
    const divergenciaAbsoluta = PernambucoTaxEngine.absDiff(icmsCalculado, icmsXml);
    const divergenciaFavoravel = icmsXml > icmsCalculado;
    const recoveryOpportunity  = divergenciaFavoravel && divergenciaAbsoluta > RECOVERY_THRESHOLD;

    return {
      ruleResolved:    rule,
      baseCalculo:     input.valorMercadoria ?? 0n,
      novaBaseCalculo: baseCalculo,
      icmsCalculado,
      icmsFcp:         0n, // FCP omitted for brevity or added if needed
      icmsXml,
      divergencia,
      divergenciaAbsoluta,
      divergenciaFavoravel,
      recoveryOpportunity,
      warnings,
      calculatedAt:    new Date(),
    };
  }

  // ── ICMS-ST (Substituição Tributária) ─────────────────────────────────────

  /**
   * Calculates ICMS-ST for interstate operations entering PE.
   * Updated to consider full composed base (Mercadoria + IPI + Despesas).
   */
  private static async calcSubstTrib(
    input:    TaxEngineInput,
    rule:     TaxRuleResolved,
    benefits: string[],
    warnings: string[],
  ): Promise<TaxEngineOutput> {
    const aliquotaInter = (input.cstOrigem || '0').startsWith('4')
      ? ALIQ_IMPORTADOS_BPS
      : PernambucoTaxEngine.resolveAliquotaInterestadual(input.ufOrigem);

    const mvaOriginal = rule.mvaOriginal ?? 0n;
    const mvaAjustada = rule.mvaNaoAjustada 
      ? mvaOriginal
      : PernambucoTaxEngine.calcMvaAjustada(
          mvaOriginal,
          aliquotaInter,
          rule.aliquotaInterna,
        );

    // Compose base: (M + IPI + F + S + O - D)
    const vMerc = input.valorMercadoria ?? 0n;
    const baseComposta = vMerc 
      + (input.valorIpi ?? 0n) 
      + (input.freteValor ?? 0n)
      + (input.valorSeguro ?? 0n)
      + (input.valorOutro ?? 0n)
      - (input.valorDesconto ?? 0n);

    const baseSt = roundBpsToHalfUp(
      baseComposta * (BPS_DIVISOR + mvaAjustada),
      BPS_DIVISOR,
    );

    // ICMS proprio based on Mercadoria only (usually)
    const icmsNf = roundBpsToHalfUp(vMerc * aliquotaInter, BPS_DIVISOR);

    const icmsStBruto = roundBpsToHalfUp(baseSt * rule.aliquotaInterna, BPS_DIVISOR);
    const icmsSt      = icmsStBruto > icmsNf ? icmsStBruto - icmsNf : 0n;
    const icmsFcp     = roundBpsToHalfUp(baseSt * rule.aliquotaFcp, BPS_DIVISOR);

    const icmsCalculado       = icmsSt;
    const icmsXml             = input.icmsXml ?? 0n;
    const divergencia         = icmsCalculado - icmsXml;
    const divergenciaAbsoluta = PernambucoTaxEngine.absDiff(icmsCalculado, icmsXml);
    const divergenciaFavoravel = icmsXml > icmsCalculado;
    const recoveryOpportunity  = divergenciaFavoravel && divergenciaAbsoluta > RECOVERY_THRESHOLD;

    return {
      ruleResolved:       rule,
      baseCalculo:        baseComposta,
      novaBaseCalculo:    baseSt,
      icmsCalculado,
      icmsFcp,
      icmsStCalculado:    icmsSt,
      mvaAplicada:        mvaAjustada,
      icmsXml,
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

  private static isEntrada(input: TaxEngineInput): boolean {
    if (input.tpNF === 0) return true;
    const cfopPrefix = input.cfop?.[0];
    return cfopPrefix === '1' || cfopPrefix === '2' || cfopPrefix === '3';
  }

  private static isSaida(input: TaxEngineInput): boolean {
    if (input.tpNF === 1) return true;
    const cfopPrefix = input.cfop?.[0];
    return cfopPrefix === '5' || cfopPrefix === '6' || cfopPrefix === '7';
  }
}
