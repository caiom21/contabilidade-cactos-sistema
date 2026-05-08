/**
 * @since v11.0 — CactosTaxEngine
 * Single entry point for the proprietary tax calculation engine.
 * Replaces applyTaxEngine() (v7.0) and runSystaxAudit() (v9.0).
 *
 * Currently supports PE only. Designed for multi-state expansion:
 * add a new engine class for each state without modifying this file
 * (Open/Closed Principle).
 *
 * Base Legal: RICMS-PE (Decreto 44.650/2017)
 */
import { PernambucoTaxEngine } from './pernambuco-tax-engine';
import { IssTaxEngine } from './iss-tax-engine';
import { TaxEngineInput, TaxEngineOutput } from './types';

export class CactosTaxEngine {
  /**
   * Calculates applicable taxes for a fiscal document (NFe or NFSe).
   */
  static async calculate(input: TaxEngineInput): Promise<TaxEngineOutput> {
    // ── Common Input guardrails ─────────────────────────────────────────────
    if (!input.dataEmissao || isNaN(input.dataEmissao.getTime())) {
      throw new Error(
        '[CactosTaxEngine] dataEmissao inválida — obrigatória para aplicar regra vigente na data de emissão.'
      );
    }

    if (!input.clientId || !input.documentId) {
      throw new Error('[CactosTaxEngine] clientId e documentId são obrigatórios.');
    }

    // ── NFSE Dispatch ───────────────────────────────────────────────────────
    if (input.fiscalType === 'NFSE') {
      return IssTaxEngine.calculateUnified(input);
    }

    // ── NFE Dispatch (Goods) ────────────────────────────────────────────────
    // NCM check only for NFE
    if (!input.ncm || input.ncm.replace(/\D/g, '').length < 4) {
      throw new Error(`[CactosTaxEngine] NCM inválido: "${input.ncm}" — mínimo 4 dígitos.`);
    }

    // Route by destination UF (currently PE only)
    if (input.ufDestino === 'PE') {
      return PernambucoTaxEngine.calculate(input);
    }

    throw new Error(
      `[CactosTaxEngine] Estado "${input.ufDestino}" ainda não suportado para NFe. `
    );
  }
}
