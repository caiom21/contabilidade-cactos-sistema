/**
 * @since v3.4 — Confidence Scorer
 * Pure function that evaluates document data completeness before automatic
 * fiscal calculation. Returns a score (0-100) and an array of reasons.
 *
 * DESIGN: No database access — all inputs are passed as parameters.
 * This makes the scorer unit-testable without database mocking.
 *
 * Score thresholds:
 *   >= 70  → APPROVED for automatic calculation
 *   < 70   → NEEDS_REVIEW — human must validate before calculation
 */

export interface ConfidenceScorerInput {
  // Document type indicators
  fiscalType:    'NFE' | 'NFSE';
  isResNFe:      boolean; // true if document is a resNFe summary (XML not available yet)
  tpNF?:         number;  // 0=Inbound, 1=Outbound (undefined = unknown)

  // Required for NFe ICMS calculation
  ncm?:          string;  // 8-digit NCM code
  cfop?:         string;  // CFOP code
  ufOrigem?:     string;  // Emitter UF
  ufDestino?:    string;  // Receiver UF

  // Required for NFe amount calculation
  valorMercadoria?: bigint;
  totalValue?:      bigint;

  // Required for NFS-e calculation
  valorServico?:    bigint;
  issAliquotaBps?:  bigint;

  // Client configuration availability
  hasRegimeTributario: boolean;
  hasUfPrincipal:      boolean;
  hasNcmRule?:         boolean; // Golden Rule exists for this NCM
}

export interface ConfidenceResult {
  /** Score from 0 to 100 */
  score:          number;
  /** true if score >= 70 (approved for automatic calculation) */
  approved:       boolean;
  /** Human-readable reasons for score deductions */
  reasons:        string[];
  /** If isResNFe, dispatch is blocked entirely */
  awaitingXml:    boolean;
}

/**
 * Evaluates document data completeness and returns a confidence score.
 * This is a pure function — no side effects, no database access.
 *
 * @param input - Document and client configuration fields needed for scoring
 * @returns ConfidenceResult with score, approval status, and deduction reasons
 */
export function scoreConfidence(input: ConfidenceScorerInput): ConfidenceResult {
  // ── Guard: resNFe summaries cannot be calculated ──────────────────────────
  if (input.isResNFe) {
    return {
      score:       0,
      approved:    false,
      reasons:     ['Documento é um resumo (resNFe) — XML completo ainda não disponível'],
      awaitingXml: true,
    };
  }

  const reasons: string[] = [];
  let score = 100;

  // ── NFS-e specific scoring ─────────────────────────────────────────────────
  if (input.fiscalType === 'NFSE') {
    if (!input.valorServico || input.valorServico <= 0n) {
      score -= 30;
      reasons.push('Valor do serviço ausente ou zero');
    }
    if (!input.issAliquotaBps || input.issAliquotaBps <= 0n) {
      score -= 20;
      reasons.push('Alíquota ISS ausente — cálculo automático impossível');
    }
    if (!input.hasRegimeTributario) {
      score -= 15;
      reasons.push('Regime tributário do cliente não configurado');
    }
    return buildResult(score, reasons);
  }

  // ── NFe specific scoring ───────────────────────────────────────────────────

  // Outbound NF (tpNF=1) does not require inbound tax calculation
  if (input.tpNF === 1) {
    return { score: 100, approved: true, reasons: [], awaitingXml: false };
  }

  // Unknown direction — apply penalty
  if (input.tpNF === undefined) {
    score -= 10;
    reasons.push('Direção da nota (tpNF) indefinida');
  }

  // NCM is critical for tax rule lookup
  if (!input.ncm || input.ncm.length !== 8) {
    score -= 35;
    reasons.push('NCM ausente ou inválido (deve ter 8 dígitos)');
  } else if (input.hasNcmRule) {
    // Bonus: Golden Rule exists for this NCM — higher certainty
    score = Math.min(100, score + 5);
  }

  // CFOP is critical for identifying operation type
  if (!input.cfop) {
    score -= 15;
    reasons.push('CFOP ausente');
  }

  // UF information is required for interstate logic (DIFAL, ST)
  if (!input.ufOrigem) {
    score -= 15;
    reasons.push('UF de origem do emitente ausente');
  }
  if (!input.ufDestino) {
    score -= 10;
    reasons.push('UF de destino ausente');
  }

  // Financial value is needed for any calculation
  const hasValue = (input.valorMercadoria && input.valorMercadoria > 0n) ||
                   (input.totalValue && input.totalValue > 0n);
  if (!hasValue) {
    score -= 20;
    reasons.push('Valor da mercadoria ausente ou zero');
  }

  // Client configuration
  if (!input.hasRegimeTributario) {
    score -= 10;
    reasons.push('Regime tributário do cliente não configurado');
  }
  if (!input.hasUfPrincipal) {
    score -= 5;
    reasons.push('UF principal do cliente não configurada');
  }

  return buildResult(score, reasons);
}

function buildResult(score: number, reasons: string[]): ConfidenceResult {
  const clampedScore = Math.max(0, Math.min(100, score));
  return {
    score:       clampedScore,
    approved:    clampedScore >= 70,
    reasons,
    awaitingXml: false,
  };
}
