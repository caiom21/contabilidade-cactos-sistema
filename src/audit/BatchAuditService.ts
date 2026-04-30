/**
 * @since v10.0 — BatchAuditService
 * Runs ICMS divergence calculation in bulk and manages reviewer workflow.
 * Uses BigInt exclusively — no floating-point arithmetic on financial values.
 */
import { prisma } from '@/lib/db';

const CONTESTATION_THRESHOLD = BigInt(
  process.env.CONTESTATION_THRESHOLD_CENTAVOS ?? '10000'  // R$ 100,00
);

export interface BatchAuditInput {
  documentIds: string[];
  userId:      string;
}

export interface BatchAuditResult {
  processed: number;
  conform:   number;
  divergent: number;
  errors:    string[];
}

export interface MarkReviewedInput {
  documentIds: string[];
  userId:      string;
}

export class BatchAuditService {

  /**
   * Calculates Δ for each document and updates auditStatus in the database.
   * Δ = |calculatedIcms - icmsXml| — BigInt centavos throughout.
   */
  async runBatchAudit(input: BatchAuditInput): Promise<BatchAuditResult> {
    const result: BatchAuditResult = { processed: 0, conform: 0, divergent: 0, errors: [] };

    const documents = await prisma.document.findMany({
      where:  { id: { in: input.documentIds } },
      select: { id: true, extraMetadata: true, calculatedIcms: true },
    });

    for (const doc of documents) {
      try {
        const meta     = (doc.extraMetadata as Record<string, unknown>) ?? {};
        const icmsXml  = BigInt(
          typeof meta.icms_origem_centavos === 'number'
            ? meta.icms_origem_centavos
            : 0
        );
        const icmsCalc = doc.calculatedIcms ?? 0n;

        const delta       = icmsCalc > icmsXml ? icmsCalc - icmsXml : icmsXml - icmsCalc;
        const isDivergent = delta > CONTESTATION_THRESHOLD;

        await prisma.document.update({
          where: { id: doc.id },
          data: {
            auditStatus:       isDivergent ? 'divergent' : 'conform',
            divergenceValue:   delta,
            needsContestation: isDivergent,
            auditedAt:         new Date(),
          },
        });

        isDivergent ? result.divergent++ : result.conform++;
        result.processed++;

      } catch {
        result.errors.push(doc.id);
      }
    }

    return result;
  }

  /**
   * Marks documents as reviewed by a specific user.
   * Records userId and timestamp for audit trail (v2.0 traceability).
   */
  async markAsReviewed(input: MarkReviewedInput): Promise<number> {
    const { count } = await prisma.document.updateMany({
      where: { id: { in: input.documentIds } },
      data: {
        isReviewed:       true,
        reviewedAt:       new Date(),
        reviewedByUserId: input.userId,
      },
    });
    return count;
  }
}
