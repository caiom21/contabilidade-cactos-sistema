/**
 * @since v11.0 — runCactosAudit
 * Replaces runSystaxAudit() (v9.0) — proprietary motor, zero external HTTP calls.
 *
 * Pipeline:
 *   1. Fetch document extraMetadata from DB
 *   2. Build TaxEngineInput via adapter
 *   3. Calculate via CactosTaxEngine (PernambucoTaxEngine for PE)
 *   4. Persist results to documents table
 *   5. Generate contestation draft if needed
 *   6. Write audit log entry
 *
 * Security: clientId is always validated — prevents cross-client data leakage.
 */
import { CactosTaxEngine }         from '@/tax-engine/cactos-tax-engine';
import { buildEngineInput }         from '@/tax-engine/adapters/from-extra-metadata';
import { generateContestationDraft } from '@/audit-engine/contestation';
import { createAuditLog } from '@/lib/db/audit';
import { prisma }                   from '@/lib/db';
import { CONTESTATION_THRESHOLD }   from '@/tax-engine/types';
import { parseNFeXML } from '@/xml-parser/parseNFeXML';
import { downloadDocument } from '../lib/storage';

const ENGINE_VERSION = '11.0.0';

// ─── Result Interface ─────────────────────────────────────────────────────────

interface CactosAuditResult {
  documentId:         string;
  auditStatus:        'conform' | 'divergent';
  icmsXml:            bigint;
  icmsCalculado:      bigint;
  divergencia:        bigint;
  divergenciaAbsoluta: bigint;
  needsContestation:  boolean;
  /** NEW v11.0: opportunity to recover credit (XML > Engine && delta > threshold) */
  recoveryOpportunity: boolean;
  decretoAplicado?:   string;
  warnings:           string[];
  auditedAt:          Date;
}

// ─── Main Function ────────────────────────────────────────────────────────────

/**
 * Runs the CactosTaxEngine audit for a single document.
 *
 * @param documentId - UUID of the document to audit
 * @param clientId   - UUID of the document's client (used to validate ownership
 *                     and load tax benefits like PRODEPE)
 */
export async function runCactosAudit(
  documentId: string,
  clientId:   string,
  overrides?: {
    regimeTributario?: 'SIMPLES_NACIONAL' | 'NORMAL' | 'MEI';
    ufDestino?:        string;
    hipoteseSimples?:  1 | 2 | 3;
    benefits?:         string[];
  }
): Promise<CactosAuditResult> {
  // 1. Fetch document — validates portfolio isolation (client must own the document)
  const document = await prisma.document.findUniqueOrThrow({
    where:  { id: documentId },
    select: {
      extraMetadata: true,
      clientId:      true,
      totalValue:    true,
      vIpi:          true,
      vIcms:         true,
      bcIcms:        true,
      vIcmsSt:       true,
      storagePath:   true,
      fileName:      true,
      client: {
        select: { responsibleUserId: true }
      }
    },
  });

  // 1.1 Auto-Healing: If specialized columns are missing, re-parse XML
  if (document.vIcms === null || document.totalValue === null) {
    const isXml = document.fileName.toLowerCase().endsWith('.xml');
    if (isXml) {
      try {
        const fileBuffer = await downloadDocument(document.storagePath);
        const xmlContent = fileBuffer.toString('utf-8');
        await parseNFeXML(xmlContent, documentId, clientId);
        
        // Refetch after parse to get the fresh values
        const refreshed = await prisma.document.findUniqueOrThrow({
          where: { id: documentId },
          select: {
            extraMetadata: true,
            clientId:      true,
            totalValue:    true,
            vIpi:          true,
            vIcms:         true,
            bcIcms:        true,
            vIcmsSt:       true,
          }
        });
        Object.assign(document, refreshed);
      } catch (parseErr) {
        console.error(`[runCactosAudit] Auto-healing failed for ${documentId}:`, parseErr);
      }
    }
  }

  // Guard: ensure document belongs to the given client (multitenant isolation)
  if (document.clientId !== clientId) {
    throw new Error(
      `[runCactosAudit] Security violation: document ${documentId} does not belong to client ${clientId}.`
    );
  }

  const meta        = (document.extraMetadata as Record<string, unknown>) ?? {};
  const engineInput = await buildEngineInput(meta, documentId, clientId, document, overrides);

  // 2. Run proprietary engine — no external HTTP
  const output = await CactosTaxEngine.calculate(engineInput);

  // 3. Determine audit outcome
  const needsContestation = output.divergenciaAbsoluta > CONTESTATION_THRESHOLD;
  const auditStatus       = needsContestation ? 'divergent' : 'conform';
  const auditedAt         = new Date();

  // 4. Persist results to database
  await prisma.document.update({
    where: { id: documentId },
    data: {
      auditStatus,
      calculatedIcms:      output.icmsCalculado,
      divergenceValue:     output.divergencia, // Signed
      needsContestation,
      auditedAt,
      // v11.0 new columns
      recoveryOpportunity: output.recoveryOpportunity,
      decretoAplicado:     output.ruleResolved.decretoNumero ?? null,
    },
  });

  // 5. Generate contestation draft if divergent or recovery opportunity
  if (needsContestation || output.recoveryOpportunity) {
    await generateContestationDraft(
      {
        documentId,
        status:              auditStatus as any,
        icmsXml:             output.icmsXml,
        icmsCalculado:       output.icmsCalculado,
        divergenciaCentavos: output.divergenciaAbsoluta,
        needsContestation,
        econetData:          undefined, // v8.0 Playwright retired
        warnings:            output.warnings,
        auditedAt,
      },
      meta,
      clientId,
    );
  }

  // 6. Audit trail
  await createAuditLog({
    action:     'SYSTEM_UPDATE',
    userId:     document.client.responsibleUserId,
    resource:   'Document',
    resourceId: documentId,
    details: {
      event:                'CACTOS_AUDIT_COMPLETED',
      engine_version:        ENGINE_VERSION,
      rule_source:           output.ruleResolved.source,
      ncm:                   engineInput.ncm,
      uf_destino:            engineInput.ufDestino,
      audit_status:          auditStatus,
      divergencia_reais:     Number(output.divergencia) / 100,
      recovery_opportunity:  output.recoveryOpportunity,
      decreto_aplicado:      output.ruleResolved.decretoNumero,
      warnings:              output.warnings,
    },
  });

  return {
    documentId,
    auditStatus,
    icmsXml:             output.icmsXml,
    icmsCalculado:       output.icmsCalculado,
    divergencia:         output.divergencia,
    divergenciaAbsoluta: output.divergenciaAbsoluta,
    needsContestation,
    recoveryOpportunity: output.recoveryOpportunity,
    decretoAplicado:     output.ruleResolved.decretoNumero,
    warnings:            output.warnings,
    auditedAt,
  };
}
