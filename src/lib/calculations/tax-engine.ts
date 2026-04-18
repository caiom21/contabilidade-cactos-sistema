/**
 * Tax Calculation Engine
 * SDD v5.0 — Módulo de Inteligência Contábil
 */

export interface TaxFormula {
  type: "flat" | "tiered" | "presumed";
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
  // common
  reductions?: { name: string; rate: number }[];
  deductions?: { name: string; value: number }[];
  minimum_rate?: number;
}

export interface CalculationResult {
  calculatedTax: number;
  breakdown: Record<string, number>;
  appliedFormula: TaxFormula;
}

/**
 * Engine segura de cálculo tributário.
 * Não utiliza eval() — todas as fórmulas são interpretadas via JSON structure.
 */
export function calculateTax(
  baseValue: number,
  formula: TaxFormula
): CalculationResult {
  const breakdown: Record<string, number> = {};
  let calculatedTax = 0;

  switch (formula.type) {
    case "flat": {
      const rate = formula.rate ?? 0;
      calculatedTax = baseValue * rate;
      breakdown["imposto_base"] = calculatedTax;
      break;
    }

    case "tiered": {
      const tiers = formula.tiers ?? [];
      let remaining = baseValue;
      let previousMax = 0;

      for (const tier of tiers) {
        if (remaining <= 0) break;
        const bracket = Math.min(remaining, tier.max - previousMax);
        const tax = bracket * tier.rate;
        breakdown[`faixa_ate_${tier.max}`] = tax;
        calculatedTax += tax;
        remaining -= bracket;
        previousMax = tier.max;
      }

      // Valor excedente da última faixa
      if (remaining > 0 && tiers.length > 0) {
        const lastRate = tiers[tiers.length - 1].rate;
        const excessTax = remaining * lastRate;
        breakdown["excedente"] = excessTax;
        calculatedTax += excessTax;
      }
      break;
    }

    case "presumed": {
      const presumption = formula.presumption_rate ?? 0.32;
      const irpjRate = formula.irpj_rate ?? 0.15;
      const csllRate = formula.csll_rate ?? 0.09;
      const additionalRate = formula.additional_rate ?? 0.10;
      const additionalThreshold = formula.additional_threshold ?? 60000;

      const presumedBase = baseValue * presumption;
      breakdown["base_presumida"] = presumedBase;

      const irpj = presumedBase * irpjRate;
      breakdown["irpj"] = irpj;

      const csll = presumedBase * csllRate;
      breakdown["csll"] = csll;

      // Adicional de IRPJ (parcela acima do threshold trimestral)
      let additional = 0;
      if (presumedBase > additionalThreshold) {
        additional = (presumedBase - additionalThreshold) * additionalRate;
        breakdown["adicional_irpj"] = additional;
      }

      calculatedTax = irpj + csll + additional;
      break;
    }
  }

  // Aplicar reduções, se houver
  if (formula.reductions) {
    for (const red of formula.reductions) {
      const reduction = calculatedTax * red.rate;
      breakdown[`reducao_${red.name}`] = -reduction;
      calculatedTax -= reduction;
    }
  }

  // Aplicar deduções fixas
  if (formula.deductions) {
    for (const ded of formula.deductions) {
      breakdown[`deducao_${ded.name}`] = -ded.value;
      calculatedTax -= ded.value;
    }
  }

  // Floor: imposto mínimo
  if (formula.minimum_rate && calculatedTax < baseValue * formula.minimum_rate) {
    calculatedTax = baseValue * formula.minimum_rate;
    breakdown["ajuste_minimo"] = calculatedTax;
  }

  // Nunca retornar valor negativo
  calculatedTax = Math.max(0, calculatedTax);

  return {
    calculatedTax: Math.round(calculatedTax * 100) / 100,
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
 * Converte Decimal do Prisma para number
 */
export function decimalToNumber(value: unknown): number {
  if (typeof value === "number") return value;
  return Number(String(value));
}
