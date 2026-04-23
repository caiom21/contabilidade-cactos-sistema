import { toCents, fromCents, Money } from "@/lib/utils/money";

export interface TaxFormula {
  type: "flat" | "tiered" | "presumed" | "frontier_sn" | "frontier_normal" | "frontier_st" | "frontier_difal";
  // flat
  rate?: number;
  // tiered
  tiers?: { max: number; rate: number }[];
  // presumed (Lucro Presumido)
  presumption_rate?: number;
  irpj_rate?: number;
  csll_rate?: number;
  additional_rate?: number;
  additional_threshold?: number;
  // frontier / ICMS
  aliq_inter?: number;
  aliq_interna?: number;
  mva_percent?: number;
  reducao_base?: number;
  // common
  reductions?: { name: string; rate: number }[];
  deductions?: { name: string; value: number }[];
  minimum_rate?: number;
}

export interface CalculationResult {
  calculatedTax: bigint;
  breakdown: Record<string, bigint>;
  appliedFormula: TaxFormula;
}

/**
 * Engine segura de cálculo tributário com precisão decimal.
 * Todos os cálculos internos usam Decimal.js e os resultados são retornados em centavos (BigInt).
 */
export function calculateTax(
  baseValueInput: number | string | bigint,
  formula: TaxFormula
): CalculationResult {
  const breakdown: Record<string, bigint> = {};
  
  // Normalizar base para centavos (BigInt)
  const baseValueCents = typeof baseValueInput === "bigint" 
    ? baseValueInput 
    : toCents(baseValueInput);

  let totalTaxCents = 0n;

  switch (formula.type) {
    case "flat": {
      const rate = formula.rate ?? 0;
      const tax = Money.percentage(baseValueCents, rate);
      breakdown["imposto_base"] = tax;
      totalTaxCents = tax;
      break;
    }

    case "tiered": {
      const tiers = formula.tiers ?? [];
      let remainingCents = baseValueCents;
      let previousMaxCents = 0n;

      for (const tier of tiers) {
        if (remainingCents <= 0n) break;
        const tierMaxCents = toCents(tier.max);
        
        const bracketCents = remainingCents < (tierMaxCents - previousMaxCents) 
          ? remainingCents 
          : (tierMaxCents - previousMaxCents);

        const tax = Money.percentage(bracketCents, tier.rate);
        breakdown[`faixa_ate_${tier.max}`] = tax;
        totalTaxCents += tax;
        remainingCents -= bracketCents;
        previousMaxCents = tierMaxCents;
      }

      // Valor excedente da última faixa
      if (remainingCents > 0n && tiers.length > 0) {
        const lastRate = tiers[tiers.length - 1].rate;
        const excessTax = Money.percentage(remainingCents, lastRate);
        breakdown["excedente"] = excessTax;
        totalTaxCents += excessTax;
      }
      break;
    }

    case "presumed": {
      const presumption = formula.presumption_rate ?? 0.32;
      const irpjRate = formula.irpj_rate ?? 0.15;
      const csllRate = formula.csll_rate ?? 0.09;
      const additionalRate = formula.additional_rate ?? 0.10;
      const additionalThresholdCents = toCents(formula.additional_threshold ?? 60000);

      const presumedBaseCents = Money.percentage(baseValueCents, presumption);
      breakdown["base_presumida"] = presumedBaseCents;

      const irpj = Money.percentage(presumedBaseCents, irpjRate);
      breakdown["irpj"] = irpj;

      const csll = Money.percentage(presumedBaseCents, csllRate);
      breakdown["csll"] = csll;

      // Adicional de IRPJ (parcela acima do threshold trimestral)
      let additional = 0n;
      if (presumedBaseCents > additionalThresholdCents) {
        additional = Money.percentage(presumedBaseCents - additionalThresholdCents, additionalRate);
        breakdown["adicional_irpj"] = additional;
      }

      totalTaxCents = irpj + csll + additional;
      break;
    }
    
    case "frontier_sn":
    case "frontier_difal": {
      const aliqInterna = formula.aliq_interna ?? 0;
      const aliqInter = formula.aliq_inter ?? 0;
      const diff = aliqInterna - aliqInter;
      
      totalTaxCents = Money.percentage(baseValueCents, diff);
      breakdown["antecipacao_valor"] = totalTaxCents;
      break;
    }

    case "frontier_normal": {
      const mva = formula.mva_percent ?? 0;
      const aliqInterna = formula.aliq_interna ?? 0;
      const aliqInter = formula.aliq_inter ?? 0;
      
      const baseSt = Money.mul(baseValueCents, 1 + mva / 100);
      breakdown["base_st"] = baseSt;
      
      const debitoSt = Money.percentage(baseSt, aliqInterna);
      const creditoInter = Money.percentage(baseValueCents, aliqInter);
      
      totalTaxCents = debitoSt - creditoInter;
      breakdown["debito_st"] = debitoSt;
      breakdown["credito_origem"] = creditoInter;
      break;
    }

    case "frontier_st": {
      const mva = formula.mva_percent ?? 0;
      const aliqInterna = formula.aliq_interna ?? 0;
      const reducao = formula.reducao_base ?? 0;
      
      const baseReduzida = Money.mul(baseValueCents, 1 - reducao / 100);
      const baseSt = Money.mul(baseReduzida, 1 + mva / 100);
      
      totalTaxCents = Money.percentage(baseSt, aliqInterna);
      breakdown["base_st_final"] = baseSt;
      breakdown["imposto_st"] = totalTaxCents;
      break;
    }
  }

  // Aplicar reduções, se houver
  if (formula.reductions) {
    for (const red of formula.reductions) {
      const reduction = Money.percentage(totalTaxCents, red.rate);
      breakdown[`reducao_${red.name}`] = BigInt(-Number(reduction));
      totalTaxCents -= reduction;
    }
  }

  // Aplicar deduções fixas (deductions)
  if (formula.deductions) {
    for (const ded of formula.deductions) {
      const deductionCents = toCents(ded.value);
      breakdown[`deducao_${ded.name}`] = -deductionCents;
      totalTaxCents -= deductionCents;
    }
  }

  // Floor: imposto mínimo
  if (formula.minimum_rate) {
    const minTaxCents = Money.percentage(baseValueCents, formula.minimum_rate);
    if (totalTaxCents < minTaxCents) {
      totalTaxCents = minTaxCents;
      breakdown["ajuste_minimo"] = totalTaxCents;
    }
  }

  // Nunca retornar valor negativo
  if (totalTaxCents < 0n) totalTaxCents = 0n;

  return {
    calculatedTax: totalTaxCents,
    breakdown,
    appliedFormula: formula,
  };
}

/**
 * Busca e captura o snapshot da fórmula de uma regra tributária
 */
export async function snapshotFormula(taxRuleVersionId: string): Promise<TaxFormula> {
  const { prisma } = await import("@/lib/db");

  const rule = await prisma.taxRuleVersion.findUniqueOrThrow({
    where: { id: taxRuleVersionId },
    select: { formula: true },
  });

  return rule.formula as unknown as TaxFormula;
}

/**
 * Converte centavos (BigInt) para Decimal se necessário
 */
export function centsToDecimal(cents: bigint | number): any {
  return fromCents(cents);
}
