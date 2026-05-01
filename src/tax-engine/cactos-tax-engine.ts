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
import { TaxEngineInput, TaxEngineOutput } from './types';

export class CactosTaxEngine {
  /**
   * Calculates applicable ICMS for a fiscal document.
   *
   * @throws {Error} if NCM is invalid (< 4 digits)
   * @throws {Error} if dataEmissao is invalid
   * @throws {Error} if ufDestino is not yet supported
   */
  static async calculate(input: TaxEngineInput): Promise<TaxEngineOutput> {
    // ── Input guardrails ────────────────────────────────────────────────────
    if (!input.ncm || input.ncm.replace(/\D/g, '').length < 4) {
      throw new Error(`[CactosTaxEngine] NCM inválido: "${input.ncm}" — mínimo 4 dígitos.`);
    }

    if (!input.dataEmissao || isNaN(input.dataEmissao.getTime())) {
      throw new Error(
        '[CactosTaxEngine] dataEmissao inválida — obrigatória para aplicar regra vigente na data de emissão.'
      );
    }

    if (!input.clientId || !input.documentId) {
      throw new Error('[CactosTaxEngine] clientId e documentId são obrigatórios.');
    }

    // ── Route by destination UF ─────────────────────────────────────────────
    if (input.ufDestino === 'PE') {
      return PernambucoTaxEngine.calculate(input);
    }

    // Extensibility point: add EngineUF_XX for new states here
    throw new Error(
      `[CactosTaxEngine] Estado "${input.ufDestino}" ainda não suportado. ` +
      `Implemente o engine para este estado antes de processar.`
    );
  }
}
