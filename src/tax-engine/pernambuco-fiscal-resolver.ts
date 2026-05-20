/**
 * @since v4.1 — Pernambuco RICMS Legal Resolver
 * Resolves fiscal regulations and legal bases for the state of Pernambuco (PE).
 * Implements a Chain of Responsibility pattern with automatic fallback logic.
 *
 * All rates and MVAs use Basis Points (Bps: 10000 = 100%).
 * Language: English.
 */

import { prisma } from "@/lib/db";
import { IFiscalResolutionContext, IFiscalRuleResult } from "@/lib/reports/conference/types";

export class PernambucoFiscalResolver {
  /**
   * Resolves the tax rules and legal texts for a given resolution context.
   */
  public async resolveRule(ctx: IFiscalResolutionContext): Promise<IFiscalRuleResult> {
    const cleanNcm = ctx.ncm.replace(/\D/g, "").padStart(8, "0");

    // 1. Specific Match Attempt: lookup the database for NCM + CST/CSOSN (+ optional CEST)
    const specificRule = await prisma.regulamentoIcmsPE.findFirst({
      where: {
        ncm: cleanNcm,
        cstCsosn: ctx.cstCsosn,
        ...(ctx.cest && { cest: ctx.cest.replace(/\D/g, "") }),
      },
    });

    if (specificRule) {
      return {
        calculationType: specificRule.mvaSubstitute ? "ST" : "NORMAL",
        mva: specificRule.mvaSubstitute || 0,
        aliquota: specificRule.internalRate,
        legalBase: specificRule.legalBaseText,
      };
    }

    // 2. Fallback Chain: fallback to PE General Normal ICMS rules
    return this.getFallbackIcmsNormal(ctx.cstCsosn);
  }

  /**
   * Hardcoded fallback logic based on Pernambuco modal tax guidelines.
   */
  private getFallbackIcmsNormal(cstCsosn: string): IFiscalRuleResult {
    // If CST/CSOSN indicates standard PE exemption or reduction (e.g. 020, 040, 041, 201)
    if (["020", "040", "041", "201"].includes(cstCsosn)) {
      return {
        calculationType: "ISENTO_REDUZIDO",
        mva: 0,
        aliquota: 2300, // Standard PE modal rate (23%) in Basis Points
        legalBase: "Art. Xº do RICMS/PE - Operação com redução de base de cálculo ou isenção padrão.",
      };
    }

    // Standard Normal ICMS
    return {
      calculationType: "NORMAL",
      mva: 0,
      aliquota: 2300, // Standard PE modal rate (23%) in Basis Points
      legalBase: "Lei nº 15.730/2016, Art. 14, I - Alíquota modal padrão do Estado de Pernambuco.",
    };
  }
}
