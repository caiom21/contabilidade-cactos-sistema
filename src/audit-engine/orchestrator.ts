import { PlaywrightScraperService } from './playwright-scraper';
import { scraperCircuitBreaker } from './circuit-breaker';
import { calcDivergencia } from './compare';
import { calculateTax, TaxFormula } from '@/lib/calculations/tax-engine';
import { persistAuditResult } from './persist';
import { generateContestationDraft } from './contestation';
import { prisma } from '@/lib/db';
import { AuditResult } from './types';
import { ScraperError } from './utils';

// Constante para System User temporária, em um cenário real pegaria do contexto/env
const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000';

const scraperService = new PlaywrightScraperService();

export async function buildAuditResult(
  documentId: string,
  selectedUf: string,
): Promise<AuditResult> {

  await prisma.auditJob.updateMany({
    where: { documentId, status: 'pending' },
    data:  { status: 'running', startedAt: new Date() },
  });

  const document = await prisma.document.findUniqueOrThrow({
    where:  { id: documentId },
    select: { extraMetadata: true, clientId: true },
  });

  const meta   = document.extraMetadata as Record<string, unknown>;
  const icmsXml = BigInt((meta.icms_origem_centavos as number) || 0);
  const baseCalculo = BigInt((meta.base_calculo_centavos as number) || 0);

  // ── Scraping com circuit breaker ─────────────────────────────────
  let econetData;
  if (!scraperCircuitBreaker.canRequest()) {
    return buildScrapeFailedResult(documentId, icmsXml, 'circuit_breaker_open');
  }

  try {
    const ncms = meta.ncms_detectados as string[] || [];
    const ncm = ncms[0] ?? '';
    econetData = await scraperService.scrapeEconetData(ncm, selectedUf);
    scraperCircuitBreaker.recordSuccess();
  } catch (err) {
    scraperCircuitBreaker.recordFailure();
    if (err instanceof ScraperError || err instanceof Error) {
      await prisma.auditJob.updateMany({
        where: { documentId, status: 'running' },
        data:  { status: 'scrape_failed', lastError: err.message },
      });
      // Em um ambiente real, aqui invocaríamos o logAudit()
      return buildScrapeFailedResult(documentId, icmsXml, err.message);
    }
    throw err;
  }

  // ── Recalcular via Engine v7.0 com alíquotas do Econet ───────────
  // Adapter inline para criar a TaxFormula baseada no EconetResult
  const formula: TaxFormula = {
    type: "frontier_sn",
    aliq_interna: Number(econetData.aliquotaInterna) / 100, // converte bps de volta para taxa bruta (ex: 20.5)
    aliq_inter: Number(econetData.aliquotaInterest) / 100,
    mva_percent: econetData.mvaVigente ? Number(econetData.mvaVigente) / 100 : 0
  };

  const engineOutput = calculateTax(baseCalculo, formula);

  // ── Calcular divergência, persistir, gerar rascunho ──────────────
  const auditResult = calcDivergencia(icmsXml, engineOutput, econetData, documentId);
  await persistAuditResult(auditResult, selectedUf);

  if (auditResult.needsContestation) {
    const draft = await generateContestationDraft(auditResult, meta, document.clientId);
    auditResult.contestationDraftId = draft.id;
  }

  return auditResult;
}

function buildScrapeFailedResult(
  documentId: string,
  icmsXml:    bigint,
  reason:     string,
): AuditResult {
  return {
    documentId,
    status:              'scrape_failed',
    icmsXml,
    icmsCalculado:       0n,
    divergenciaCentavos: 0n,
    needsContestation:   false,
    warnings:            [`scrape_failed: ${reason}`],
    auditedAt:           new Date(),
  };
}
