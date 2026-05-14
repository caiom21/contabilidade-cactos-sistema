/**
 * @since v3.4 — Fiscal Dispatch Worker
 * Asynchronous worker that processes fiscal dispatch jobs from the pg-boss queue.
 *
 * Pipeline per job:
 *   1. Load document + client configuration from DB
 *   2. Guard: resNFe summary → mark as awaiting_full_xml and return
 *   3. Run ConfidenceScorer on loaded data
 *   4. Guard: score < 70 → mark as needs_review and return
 *   5. Apply NcmClientRule overrides (Golden Rules)
 *   6. Build TaxEngineInput from document data
 *   7. CactosTaxEngine.calculate()
 *   8. Persist FiscalCalculation (versioned)
 *   9. Update Document.auditStatus
 *
 * Security: validates that document belongs to the given clientId
 * before processing — prevents cross-client data access.
 */
import { prisma } from '@/lib/db';
import { CactosTaxEngine } from '@/tax-engine/cactos-tax-engine';
import type { TaxEngineInput } from '@/tax-engine/types';
import type { ScenarioType } from '@/tax-engine/types';
import { scoreConfidence } from './confidence-scorer';

const ENGINE_VERSION = '3.4.0';

/**
 * Main entry point for the Fiscal Dispatch Worker.
 * Called by the Route Handler or inline worker loop.
 *
 * @param documentId - UUID of the document to process
 * @param clientId   - UUID of the client (used for security ownership check)
 */
export async function dispatchFiscalCalculation(
  documentId: string,
  clientId: string
): Promise<void> {
  // ── 1. Load document with required fields ─────────────────────────────────
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id:               true,
      clientId:         true,
      fiscalType:       true,
      sourceType:       true,
      parseStatus:      true,
      tpNF:             true,
      extraMetadata:    true,
      totalValue:       true,
      vIcms:            true,
      bcIcms:           true,
      issAliquota:      true,
      vIss:             true,
      vIssRetido:       true,
      vPisRetido:       true,
      vCofinsRetido:    true,
      vCsllRetido:      true,
      vIrRetido:        true,
      vInssRetido:      true,
    },
  });

  if (!document) {
    throw new Error(`[FiscalDispatchWorker] Document not found: ${documentId}`);
  }

  // ── 2. Security: ownership check ─────────────────────────────────────────
  if (document.clientId !== clientId) {
    throw new Error(
      `[FiscalDispatchWorker] SECURITY: Document ${documentId} does not belong to client ${clientId}`
    );
  }

  // ── 3. Load client configuration ─────────────────────────────────────────
  const clientConfig = await prisma.clientConfiguration.findUnique({
    where:  { clientId },
    select: { regimeTributario: true, ufPrincipal: true, hipoteseSimples: true, aliquotaSimplesBps: true },
  });

  // ── 4. Extract NFe metadata from extraMetadata JSON ──────────────────────
  const meta = (document.extraMetadata as Record<string, unknown>) ?? {};
  const ncm      = (meta['ncm'] as string | undefined);
  const cfop     = (meta['cfop'] as string | undefined);
  const ufOrigem = (meta['ufOrigem'] as string | undefined);
  const ufDestino = clientConfig?.ufPrincipal ?? 'PE';

  // ── 5. Check resNFe (summary-only document) ───────────────────────────────
  const isResNFe = document.sourceType === 'SEFAZ_RES_NFE';

  // ── 6. Check if a Golden Rule (NcmClientRule) exists for this NCM ────────
  let hasNcmRule = false;
  let ncmRuleFinalidade: string | undefined;
  if (ncm) {
    const ncmRule = await prisma.ncmClientRule.findUnique({
      where: { clientId_ncm: { clientId, ncm } },
    });
    if (ncmRule) {
      hasNcmRule    = true;
      ncmRuleFinalidade = ncmRule.finalidadeCompra;
    }
  }

  // ── 7. Run ConfidenceScorer ───────────────────────────────────────────────
  const valorMercadoria = meta['valorMercadoria']
    ? BigInt(String(meta['valorMercadoria']))
    : undefined;
  const valorServico = document.vIss ?? undefined;

  const confidence = scoreConfidence({
    fiscalType:          document.fiscalType as 'NFE' | 'NFSE',
    isResNFe,
    tpNF:                document.tpNF ?? undefined,
    ncm,
    cfop,
    ufOrigem,
    ufDestino,
    valorMercadoria,
    totalValue:          document.totalValue ?? undefined,
    valorServico,
    issAliquotaBps:      document.issAliquota ?? undefined,
    hasRegimeTributario: !!clientConfig?.regimeTributario,
    hasUfPrincipal:      !!clientConfig?.ufPrincipal,
    hasNcmRule,
  });

  // ── 8. Handle resNFe (summary-only) — Auto-Manifest & Download ──────────
  if (confidence.awaitingXml) {
    console.info(`[FiscalDispatchWorker] ${documentId} is resNFe. Triggering auto-manifestation...`);
    
    // ── v12.0 Throttle: Avoid hitting SEFAZ rate limits (consChNFe has tight limits)
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const { SefazAutomationService } = await import('@/sefaz/SefazAutomationService');
    const sefazAuto = new SefazAutomationService();
    
    // Get accessKey from extraMetadata
    const accessKey = meta['accessKey'] as string | undefined;
    if (!accessKey) {
      console.error(`[FiscalDispatchWorker] Missing accessKey for resNFe ${documentId}`);
      await prisma.document.update({
        where: { id: documentId },
        data:  { auditStatus: 'needs_review' },
      });
      return;
    }

    const autoResult = await sefazAuto.manifestAndDownload(clientId, accessKey);

    if (autoResult.success && autoResult.xml) {
      console.info(`[FiscalDispatchWorker] Full XML obtained for ${documentId}. Updating and re-parsing...`);
      
      const { parseNFeXML } = await import('@/xml-parser/parseNFeXML');
      const fileSize = Buffer.byteLength(autoResult.xml, 'utf8');

      // Update document to become a full procNFe
      await prisma.document.update({
        where: { id: documentId },
        data: {
          rawXml:      autoResult.xml,
          fileSize,
          sourceType:  'SEFAZ_CAPTURE', // Promoted from RES_NFE
          fileName:    `${accessKey}-procNFe.xml`,
          parseStatus: 'pending' // Force re-parse
        }
      });

      // Re-parse metadata from full XML
      await parseNFeXML(autoResult.xml, documentId, clientId);
      
      // Re-load the document with new metadata to continue calculation in the same run
      return dispatchFiscalCalculation(documentId, clientId);
    }

    // Still no XML? Mark as awaiting and exit. 
    // The pg-boss retry or a manual sync will pick it up later.
    await prisma.document.update({
      where: { id: documentId },
      data:  { auditStatus: 'awaiting_full_xml' },
    });
    console.info(`[FiscalDispatchWorker] ${documentId} → awaiting_full_xml (Manifested, waiting for SEFAZ release)`);
    return;
  }

  // ── 9. Handle low confidence — mark needs_review and exit ────────────────
  if (!confidence.approved) {
    await persistFiscalCalculation(documentId, clientId, 'NEEDS_REVIEW', confidence.score, true, confidence.reasons.join('; '));
    await prisma.document.update({
      where: { id: documentId },
      data:  { auditStatus: 'needs_review' },
    });
    console.warn(
      `[FiscalDispatchWorker] ${documentId} → needs_review (score: ${confidence.score}, reasons: ${confidence.reasons.join('; ')})`
    );
    return;
  }

  // ── 10. Build TaxEngineInput ──────────────────────────────────────────────
  const finalidadeCompra = (
    ncmRuleFinalidade ??
    (meta['finalidadeCompra'] as string | undefined) ??
    'USO_CONSUMO'
  ) as TaxEngineInput['finalidadeCompra'];

  const input: TaxEngineInput = {
    clientId,
    documentId,
    fiscalType:       document.fiscalType as 'NFE' | 'NFSE',
    tpNF:             document.tpNF ?? 0,
    dataEmissao:      new Date(),
    ufOrigem:         ufOrigem ?? 'PE',
    ufDestino,
    ncm,
    cfop,
    valorMercadoria,
    icmsXml:          document.vIcms ?? 0n,
    freteValor:       meta['freteValor'] ? BigInt(String(meta['freteValor'])) : undefined,
    valorIpi:         meta['valorIpi'] ? BigInt(String(meta['valorIpi'])) : undefined,
    valorServico:     document.vIss ?? undefined,
    issXml:           document.vIss ?? undefined,
    issAliquotaBps:   document.issAliquota ?? undefined,
    issRetido:        (document.vIssRetido ?? 0n) > 0n,
    vPisRetido:       document.vPisRetido ?? undefined,
    vCofinsRetido:    document.vCofinsRetido ?? undefined,
    vCsllRetido:      document.vCsllRetido ?? undefined,
    vIrRetido:        document.vIrRetido ?? undefined,
    vInssRetido:      document.vInssRetido ?? undefined,
    regimeTributario: (clientConfig?.regimeTributario as TaxEngineInput['regimeTributario']) ?? 'REGIME_NORMAL',
    finalidadeCompra,
    hipoteseSimples:  clientConfig?.hipoteseSimples as 1 | 2 | 3 | undefined,
    aliquotaSimplesBps: clientConfig?.aliquotaSimplesBps ?? undefined,
  };

  // ── 11. Run CactosTaxEngine ───────────────────────────────────────────────
  const result = await CactosTaxEngine.calculate(input);

  // ── 12. Identify ScenarioType from engine output ──────────────────────────
  const scenario = identifyScenario(input, result);

  // ── 13. Persist FiscalCalculation ────────────────────────────────────────
  await persistFiscalCalculation(
    documentId,
    clientId,
    scenario,
    confidence.score,
    false,
    undefined,
    result,
    input
  );

  // ── 14. Update Document.auditStatus ──────────────────────────────────────
  const divergencia = result.divergenciaAbsoluta;
  const newAuditStatus = divergencia > 0n ? 'divergente' : 'ok';
  await prisma.document.update({
    where: { id: documentId },
    data: {
      auditStatus:        newAuditStatus,
      calculatedIcms:     result.icmsCalculado,
      divergenceValue:    result.divergencia,
      recoveryOpportunity: result.recoveryOpportunity,
      decretoAplicado:    result.ruleResolved.decretoNumero ?? null,
      auditedAt:          new Date(),
    },
  });

  console.info(
    `[FiscalDispatchWorker] ${documentId} → ${newAuditStatus} (scenario: ${scenario}, score: ${confidence.score})`
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function identifyScenario(
  input: TaxEngineInput,
  result: Awaited<ReturnType<typeof CactosTaxEngine.calculate>>
): ScenarioType {
  if (input.fiscalType === 'NFSE') return 'ISS';
  if (input.tpNF === 1)            return 'OUTBOUND';
  if (input.ufOrigem === input.ufDestino) return 'INTERNAL';
  if (result.icmsStCalculado && result.icmsStCalculado > 0n) return 'ST';
  if (input.regimeTributario === 'SIMPLES_NACIONAL' && input.hipoteseSimples === 2) return 'ANTECIPACAO_PARCIAL';
  if (input.regimeTributario === 'SIMPLES_NACIONAL') return 'DIFAL_SIMPLES';
  return 'DIFAL';
}

async function persistFiscalCalculation(
  documentId:     string,
  clientId:       string,
  scenarioType:   ScenarioType,
  confidenceScore: number,
  reviewRequired: boolean,
  reviewReason?:  string,
  result?:        Awaited<ReturnType<typeof CactosTaxEngine.calculate>>,
  input?:         TaxEngineInput
): Promise<void> {
  // Calculate next version number (versioned calculation history)
  const lastCalc = await prisma.fiscalCalculation.findFirst({
    where:   { documentId },
    orderBy: { version: 'desc' },
    select:  { version: true },
  });
  const version = (lastCalc?.version ?? 0) + 1;

  await prisma.fiscalCalculation.create({
    data: {
      documentId,
      clientId,
      version,
      scenarioType,
      confidenceScore,
      reviewRequired,
      reviewReason:    reviewReason ?? null,
      baseCalculo:     result?.baseCalculo     ?? 0n,
      novaBaseCalculo: result?.novaBaseCalculo ?? 0n,
      icmsCalculado:   result?.icmsCalculado   ?? 0n,
      icmsFcp:         result?.icmsFcp         ?? 0n,
      icmsStCalculado: result?.icmsStCalculado ?? null,
      mvaAplicada:     result?.mvaAplicada     ?? null,
      aliquotaInterna: result?.ruleResolved.aliquotaInterna ?? 0n,
      aliquotaInterest: input?.ufOrigem !== input?.ufDestino
        ? (result?.ruleResolved as any)?.aliquotaInterestadual ?? null
        : null,
      ruleSource:      result?.ruleResolved.source ?? 'CONFIDENCE_FAILED',
      decretoAplicado: result?.ruleResolved.decretoNumero ?? null,
      warnings:        result?.warnings ?? (reviewReason ? [reviewReason] : []),
      calculatedByVer: ENGINE_VERSION,
    },
  });
}
