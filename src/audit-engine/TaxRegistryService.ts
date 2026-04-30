import { TaxFormula, calculateTax } from '@/lib/calculations/tax-engine';

export interface InternalAuditResult {
  icmsXml: bigint;
  icmsCalculado: bigint;
  divergenciaCentavos: bigint;
  needsContestation: boolean;
  appliedRate: number;
}

export class TaxRegistryService {
  /**
   * Limiar de R$ 100,00 (10.000 centavos)
   */
  private static readonly CONTESTATION_THRESHOLD = 10_000n;

  /**
   * Alíquotas base por UF.
   * Valores formatados em Float (0.205 = 20.5%)
   */
  private static readonly STATE_RATES: Record<string, number> = {
    PE: 0.205, // 20.5%
    // Para simplificar no momento, outras UFs usarão fallback de 18%
  };

  /**
   * Pega a alíquota de acordo com o estado
   */
  static getRateForUf(uf: string): number {
    return this.STATE_RATES[uf.toUpperCase()] || 0.18;
  }

  /**
   * Executa a matemática de Gross-up Base Dupla / ICMS e compara com a extraída
   */
  static calculateInternalAudit(uf: string, extraMetadata: Record<string, any>): InternalAuditResult {
    // Busca dados nativos do XML (valores extraídos em extra_metadata)
    // O fallback é 0n caso o XML não tenha vindo com os campos preenchidos
    const icmsXml = BigInt(extraMetadata?.financials?.icmsValue || 0);
    const totalValue = BigInt(extraMetadata?.financials?.totalValue || 0);

    const aliqInterna = this.getRateForUf(uf);

    // Como especificado no Prompt, a v7.0 tem suporte a fórmulas matemáticas.
    // Aplicando a Gross-up Base Dupla para Antecipação/ICMS Fronteira:
    // (Poderia ser frontier_normal, frontier_sn. Vamos usar 'flat' ou 'frontier_sn' base dependendo da regra exata)
    // Para efeito de aderência ao prompt, usamos 'frontier_sn' que a engine já conhece para gross-up de antecipação.
    const formula: TaxFormula = {
      type: 'frontier_sn',
      aliq_interna: aliqInterna,
      aliq_inter: 0.07 // Exemplo fixo de entrada
    };

    const calculation = calculateTax(totalValue, formula);
    const icmsCalculado = calculation.calculatedTax;

    // Diferença Absoluta
    let divergenciaCentavos = 0n;
    if (icmsCalculado > icmsXml) {
      divergenciaCentavos = icmsCalculado - icmsXml;
    } else {
      divergenciaCentavos = icmsXml - icmsCalculado;
    }

    const needsContestation = divergenciaCentavos > this.CONTESTATION_THRESHOLD;

    return {
      icmsXml,
      icmsCalculado,
      divergenciaCentavos,
      needsContestation,
      appliedRate: aliqInterna,
    };
  }
}
