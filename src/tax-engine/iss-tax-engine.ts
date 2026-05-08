import { TaxEngineInput, TaxEngineOutput, BPS_DIVISOR, RECOVERY_THRESHOLD, roundBpsToHalfUp } from './types';

export class IssTaxEngine {
  /**
   * Unified calculation for NFSe (Services).
   * Calculates ISS divergence and Federal Retentions.
   */
  static async calculateUnified(input: TaxEngineInput): Promise<TaxEngineOutput> {
    const valorServico = input.valorServico || 0n;
    const aliquotaBps  = input.issAliquotaBps || 0n;
    const regime       = input.regimeTributario;
    
    // 1. Calculate ISS: (Servico * Aliquota) / 10000
    const issCalculado = roundBpsToHalfUp(valorServico * aliquotaBps, BPS_DIVISOR);
    
    // 2. Compare ISS with XML
    const issXml = input.issXml || 0n;
    const divergencia = issCalculado - issXml;
    const divergenciaAbs = divergencia < 0n ? -divergencia : divergencia;

    // 3. Federal Retentions Audit (Standard Expected Rates)
    // Rates in BPS
    const RATE_PIS_NORMAL    = 165n; // 1.65% (Lucro Real)
    const RATE_PIS_PRESUMIDO = 65n;  // 0.65% (Lucro Presumido)
    const RATE_COFINS_NORMAL = 760n; // 7.60% (Lucro Real)
    const RATE_COFINS_PRESUM = 300n; // 3.00% (Lucro Presumido)
    const RATE_CSLL          = 100n; // 1.00%
    const RATE_IR            = 150n; // 1.50%
    const MIN_RET_FEDERAL    = 1000n; // R$ 10,00 limit for PCC (Pis/Cofins/Csll)
    const MIN_RET_IR         = 1000n; // R$ 10,00 limit for IR

    const isNormal = regime === 'REGIME_NORMAL';
    const pisRate    = isNormal ? RATE_PIS_NORMAL : RATE_PIS_PRESUMIDO;
    const cofinsRate = isNormal ? RATE_COFINS_NORMAL : RATE_COFINS_PRESUM;

    const pisExpected    = roundBpsToHalfUp(valorServico * pisRate, BPS_DIVISOR);
    const cofinsExpected = roundBpsToHalfUp(valorServico * cofinsRate, BPS_DIVISOR);
    const csllExpected   = roundBpsToHalfUp(valorServico * RATE_CSLL, BPS_DIVISOR);
    const irExpected     = roundBpsToHalfUp(valorServico * RATE_IR, BPS_DIVISOR);

    const warnings: string[] = [];

    // Audit PCC (Pis/Cofins/Csll) - Sum of PCC must exceed R$ 10 for mandatory retention
    const pccSum = pisExpected + cofinsExpected + csllExpected;
    if (pccSum > MIN_RET_FEDERAL) {
      if (input.vPisRetido === 0n && pisExpected > 0n)    warnings.push(`PIS retido ausente (esperado ~R$ ${Number(pisExpected)/100})`);
      if (input.vCofinsRetido === 0n && cofinsExpected > 0n) warnings.push(`COFINS retido ausente (esperado ~R$ ${Number(cofinsExpected)/100})`);
      if (input.vCsllRetido === 0n && csllExpected > 0n)   warnings.push(`CSLL retido ausente (esperado ~R$ ${Number(csllExpected)/100})`);
    }

    // Audit IR
    if (irExpected > MIN_RET_IR && input.vIrRetido === 0n) {
      warnings.push(`IR retido ausente (esperado ~R$ ${Number(irExpected)/100})`);
    }

    if (divergenciaAbs > RECOVERY_THRESHOLD) {
      warnings.push(`Divergência de ISS: R$ ${Number(divergenciaAbs)/100} (${divergencia > 0n ? 'A recolher' : 'Recuperável'})`);
    }

    return {
      ruleResolved: {
        source: 'MODAL_DEFAULT',
        ncm: '00000000',
        aliquotaInterna: aliquotaBps,
        aliquotaFcp: 0n,
        isSubstTrib: input.issRetido || false,
        reducaoBase: 0n,
        validFrom: new Date(),
      },
      baseCalculo:      valorServico,
      novaBaseCalculo:  valorServico,
      icmsCalculado:    issCalculado, 
      icmsFcp:          0n,
      icmsXml:          issXml,
      divergencia,
      divergenciaAbsoluta: divergenciaAbs,
      divergenciaFavoravel: issXml > issCalculado,
      recoveryOpportunity:  (issXml > issCalculado) && (divergenciaAbs > RECOVERY_THRESHOLD),
      warnings,
      calculatedAt: new Date(),

      // Retentions
      vIssRetido:    input.issRetido ? issXml : 0n,
      vPisRetido:    input.vPisRetido || 0n,
      vCofinsRetido: input.vCofinsRetido || 0n,
      vCsllRetido:   input.vCsllRetido || 0n,
      vIrRetido:     input.vIrRetido || 0n,
      vInssRetido:   input.vInssRetido || 0n,
    };
  }
}
