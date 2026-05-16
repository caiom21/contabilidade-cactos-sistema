/**
 * @since v11.0 — runCactosAudit
 * Replaces runSystaxAudit() (v9.0) — proprietary motor, zero external HTTP calls.
 * 
 * v11.3 — Hybrid Support (NFE + NFSE)
 */
import { CactosTaxEngine }         from '@/tax-engine/cactos-tax-engine';
import { buildEngineInput }         from '@/tax-engine/adapters/from-extra-metadata';
import { createAuditLog } from '@/lib/db/audit';
import { prisma }                   from '@/lib/db';
import { CONTESTATION_THRESHOLD }   from '@/tax-engine/types';

const ENGINE_VERSION = '11.3.0';

// ─── Result Interface ─────────────────────────────────────────────────────────

interface CactosAuditResult {
  documentId:         string;
  auditStatus:        'conform' | 'divergent';
  icmsXml:            bigint;
  icmsCalculado:      bigint;
  divergencia:        bigint;
  divergenciaAbsoluta: bigint;
  recoveryOpportunity: boolean;
  decretoAplicado?:   string;
  warnings:           string[];
  auditedAt:          Date;
}

// ─── Main Function ────────────────────────────────────────────────────────────

export async function runCactosAudit(
  documentId: string,
  clientId:   string,
  overrides?: {
    regimeTributario?: 'SIMPLES_NACIONAL' | 'REGIME_NORMAL' | 'MEI';
    ufDestino?:        string;
    hipoteseSimples?:  1 | 2 | 3;
    benefits?:         string[];
  }
): Promise<CactosAuditResult> {
  const document = await prisma.document.findUniqueOrThrow({
    where:  { id: documentId },
    select: {
      extraMetadata: true,
      clientId:      true,
      fiscalType:    true,
      totalValue:    true,
      vIpi:          true,
      vIcms:         true,
      vIss:          true,
      vIssRetido:    true,
      issAliquota:   true,
      bcIcms:        true,
      vInssRetido:   true,
      tpNF:          true,
      storagePath:   true,
      fileName:      true,
      client: {
        select: { responsibleUserId: true }
      }
    },
  });

  if (document.clientId !== clientId) {
    throw new Error(`[runCactosAudit] Security violation for document ${documentId}`);
  }

  const meta        = (document.extraMetadata as Record<string, unknown>) ?? {};
  let auditStatus: 'conform' | 'divergent' = 'conform';
  const auditedAt = new Date();

  // ── 1. Run Audit via Unified Tax Engine ──────────────────────────────────
  const engineInput = await buildEngineInput(meta, documentId, clientId, document, overrides);
  const output = await CactosTaxEngine.calculate(engineInput);

  auditStatus       = output.divergenciaAbsoluta > CONTESTATION_THRESHOLD ? 'divergent' : 'conform';

  await prisma.document.update({
    where: { id: documentId },
    data: {
      auditStatus,
      calculatedIcms:      output.icmsCalculado,
      divergenceValue:     output.divergencia,
      auditedAt,
      recoveryOpportunity: output.recoveryOpportunity,
      decretoAplicado:     output.ruleResolved.decretoNumero ?? null,
      // NFSe Retentions
      vIssRetido:          output.vIssRetido,
      vPisRetido:          output.vPisRetido,
      vCofinsRetido:       output.vCofinsRetido,
      vCsllRetido:         output.vCsllRetido,
      vIrRetido:           output.vIrRetido,
      vInssRetido:         output.vInssRetido,
    },
  });


  await createAuditLog({
    action:     'SYSTEM_UPDATE',
    userId:     document.client.responsibleUserId,
    resource:   'Document',
    resourceId: documentId,
    details: {
      event:                'CACTOS_AUDIT_COMPLETED',
      engine_version:        ENGINE_VERSION,
      rule_source:           output.ruleResolved.source,
      audit_status:          auditStatus,
      divergencia_reais:     Number(output.divergencia) / 100,
      recovery_opportunity:  output.recoveryOpportunity,
    },
  });

  return {
    documentId, auditStatus,
    icmsXml:             output.icmsXml,
    icmsCalculado:       output.icmsCalculado,
    divergencia:         output.divergencia,
    divergenciaAbsoluta: output.divergenciaAbsoluta,
    recoveryOpportunity: output.recoveryOpportunity,
    decretoAplicado:     output.ruleResolved.decretoNumero,
    warnings:            output.warnings,
    auditedAt,
  };
}
