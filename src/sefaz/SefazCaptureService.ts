import https from 'node:https';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { XMLParser } from 'fast-xml-parser';
import { prisma as db } from '@/lib/db';
import { SefazSoapBuilder } from './soap/SefazSoapBuilder';
import { resolveEndpoint, SOAP_ACTION_DIST } from './constants/endpoints';
import { parseNFeXML } from '@/xml-parser/parseNFeXML';
import { runCactosAudit } from '@/audit/run-cactos-audit';
import { NsuTrackerService } from './NsuTrackerService';
import { logCertificateEvent } from '@/certificates/certificate-events';
import { BaseCaptureEngine } from '@/lib/capture/BaseCaptureEngine';
/// @since v3.4 — Fiscal Dispatcher (async queue)
import { enqueueFiscalDispatch } from '@/lib/queue/boss';

const gunzip = promisify(zlib.gunzip);

// ── Tipos ─────────────────────────────────────────────────────────
export interface CaptureResult {
  clientId: string;
  downloaded: number;
  skipped: number;
  errors: number;
  auditedAuto: number;
  lastNsu: string;
  durationMs: number;
}

// SefazRetDoc mantido apenas para compatibilidade temporária de tipos internos
interface SefazRetDoc {
  schema: string;
  chNFe?: string;
  xmlGzip: string;
}

const SEFAZ_STATUS = {
  DOCUMENTOS_ENCONTRADOS: '138',
  SEM_DOCUMENTOS: '137',
  SERVICO_PARALISO: '108',
  SERVICO_EM_OPERACAO: '107',
} as const;

/**
 * @since v11.2 — SefazCaptureService
 * Refactored to use BaseCaptureEngine for secure certificate handling.
 */
export class SefazCaptureService extends BaseCaptureEngine {
  private readonly xmlParser: XMLParser;
  private readonly ambiente: 1 | 2;

  constructor() {
    super();
    this.ambiente = (process.env.SEFAZ_AMBIENTE === '2') ? 2 : 1;

    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      parseTagValue: true,
      trimValues: true,
      isArray: (tagName) => ['docZip', 'detEvento'].includes(tagName),
    });
  }

  /**
   * Ponto de entrada principal.
   */
  async captureForClient(clientId: string): Promise<CaptureResult> {
    return this.withClientCertificate(clientId, async ({ httpsAgent, dispatcher, certificateId, pfxBuffer, pfxPassword }) => {
      const startTime = Date.now();
      const result: CaptureResult = {
        clientId, downloaded: 0, skipped: 0,
        errors: 0, auditedAuto: 0, lastNsu: '0',
        durationMs: 0,
      };

      const client = await db.client.findUniqueOrThrow({
        where: { id: clientId },
        select: {
          cnpj: true,
          nomeRazaoSocial: true,
          responsibleUserId: true,
          configuration: {
            select: { ufPrincipal: true }
          }
        },
      });

      const uf = client.configuration?.ufPrincipal || 'PE';
      const uploadedById = client.responsibleUserId;

      const nsuTracker = new NsuTrackerService();
      const ultimoNsu = await nsuTracker.getLastNsu(clientId);
      
      // Hexagonal Setup
      const { SefazDFeAdapter } = await import('../infrastructure/sefaz/adapters/SefazDFeAdapter');
      const { FetchNFeDistribution } = await import('../application/nfe/use-cases/FetchNFeDistribution');
      const adapter = new SefazDFeAdapter();
      const fetchUseCase = new FetchNFeDistribution(adapter);

      let nsuAtual = ultimoNsu;
      let continuar = true;

      // ── v12.0 SEFAZ Block Governance ──────────────────────────────────────────
      const configCheck = await db.clientConfiguration.findUnique({
        where: { clientId },
        select: { sefazBlockedUntil: true, sefazBlockReason: true }
      });

      if (configCheck?.sefazBlockedUntil && configCheck.sefazBlockedUntil > new Date()) {
        const remaining = Math.ceil((configCheck.sefazBlockedUntil.getTime() - Date.now()) / 60000);
        throw new Error(
          `Sincronização bloqueada pela SEFAZ por Consumo Indevido. ` +
          `Tente novamente em ${remaining} minutos. Razão: ${configCheck.sefazBlockReason}`
        );
      }

      try {
        while (continuar) {
          const resultBatch = await fetchUseCase.execute(
            {
              cnpj: client.cnpj,
              uf: uf,
              lastNsu: nsuAtual,
              ambiente: this.ambiente,
            },
            { pfx: pfxBuffer, password: pfxPassword }
          );

          if (resultBatch.cStat === SEFAZ_STATUS.SEM_DOCUMENTOS) {
            continuar = false;
            break;
          }

          if (resultBatch.cStat !== SEFAZ_STATUS.DOCUMENTOS_ENCONTRADOS) {
            throw new Error(
              `SEFAZ retornou status inesperado: ${resultBatch.cStat} — ${resultBatch.xMotivo}`
            );
          }

          for (const nfeDoc of resultBatch.documents) {
            try {
              // Convert NFeDocument back to SefazRetDoc for processing (compatibility)
              const doc: SefazRetDoc = {
                schema: nfeDoc.schema,
                chNFe: nfeDoc.accessKey,
                xmlGzip: '', // Not used anymore since we already have the XML
              };
              
              // We pass the already parsed xmlString if available
              const ctx = { clientId, certificateId, httpsAgent, dispatcher, pfxBuffer, pfxPassword };
              await this.processDocumentHexagonal(nfeDoc, ctx, result, uploadedById);
            } catch (docErr) {
              console.error('[SefazCapture] Erro ao processar documento:', docErr);
              result.errors++;
            }
          }

          nsuAtual = resultBatch.ultNSU;
          continuar = resultBatch.ultNSU !== resultBatch.maxNSU && resultBatch.documents.length > 0;
          await nsuTracker.updateLastNsu(clientId, resultBatch.ultNSU);
        }
      } catch (mainErr: any) {
        console.error('[SefazCapture] Erro fatal no loop:', mainErr);
        (result as any).errorMessage = mainErr.message;
        result.errors++;

        // ── v12.0 Handle 656 (Consumo Indevido) ──
        if (mainErr.message.includes('656') || mainErr.message.includes('Consumo Indevido')) {
          const blockedUntil = new Date(Date.now() + 60 * 60 * 1000); // +1 hora
          await db.clientConfiguration.update({
            where: { clientId },
            data: {
              sefazBlockedUntil: blockedUntil,
              sefazBlockReason: 'Rejeição 656: Consumo Indevido detectado durante a captura.',
            }
          });
        }
      }

      result.lastNsu = nsuAtual;
      result.durationMs = Date.now() - startTime;

      await logCertificateEvent({
        certificateId,
        clientId,
        action: 'SEFAZ_CAPTURE_COMPLETED',
        performedBy: 'SYSTEM',
        success: result.errors === 0,
        details: result as unknown as Record<string, unknown>,
      });

      return result;
    });
  }

  private async processDocumentHexagonal(
    nfeDoc: import('../domain/nfe/entities/nfe-document.entity').NFeDocument,
    ctx: import('../lib/capture/BaseCaptureEngine').CaptureContext,
    result: CaptureResult,
    uploadedById: string,
  ): Promise<void> {
    const { clientId } = ctx;
    const { accessKey, xml: xmlString, schema, type } = nfeDoc;

    if (!accessKey || accessKey.length !== 44) {
      result.skipped++;
      return;
    }

    const exists = await db.document.findUnique({
      where: { nfeAccessKey: accessKey },
      select: { id: true },
    });
    if (exists) { result.skipped++; return; }

    const isNFeCompleta = type === 'procNFe';
    const isResumo = type === 'resNFe';

    if (!isNFeCompleta && !isResumo) {
      result.skipped++;
      return;
    }

    const xmlFinal = isNFeCompleta
      ? xmlString
      : await this.downloadXmlCompleto(accessKey, ctx);

    if (!xmlFinal) { result.errors++; return; }

    const fileSize = Buffer.byteLength(xmlFinal, 'utf8');

    const document = await db.document.create({
      data: {
        clientId,
        nfeAccessKey: accessKey,
        parseStatus: 'pending',
        auditStatus: 'pending',
        isReviewed: false,
        sourceType: 'SEFAZ_CAPTURE',
        rawXml: xmlFinal,
        fileName: `${accessKey}-procNFe.xml`,
        fileSize,
        mimeType: 'application/xml',
        storagePath: `sefaz/capture/${clientId}/${accessKey}-procNFe.xml`,
        documentType: 'NF',
        uploadedById,
      },
    });

    result.downloaded++;

    // ── v3.4 Fiscal Dispatcher: async queue (when enabled via env flag) ──────
    // FISCAL_DISPATCHER_ENABLED=true  → enqueue job and skip synchronous audit
    // FISCAL_DISPATCHER_ENABLED=false → default: run synchronous audit (legacy)
    const USE_ASYNC_DISPATCHER = process.env.FISCAL_DISPATCHER_ENABLED === 'true';

    if (USE_ASYNC_DISPATCHER) {
      try {
        await parseNFeXML(xmlFinal, document.id, clientId);
        await enqueueFiscalDispatch({ documentId: document.id, clientId, priority: 'HIGH' });
        result.auditedAuto++;
      } catch (dispatchErr) {
        console.error(`[SefazCapture] Dispatcher enqueue falhou para ${accessKey}:`, dispatchErr);
      }
      return;
    }

    // ── Legacy synchronous audit (fallback) ────────────────────────────────
    try {
      await parseNFeXML(xmlFinal, document.id, clientId);
      await runCactosAudit(document.id, clientId);
      result.auditedAuto++;
    } catch (pipelineErr) {
      console.error(`[SefazCapture] Pipeline falhou para ${accessKey}:`, pipelineErr);
    }
  }

  private async downloadXmlCompleto(
    chave: string,
    ctx: import('../lib/capture/BaseCaptureEngine').CaptureContext,
  ): Promise<string | null> {
    // Manter temporariamente o download direto ou migrar para o adaptador também?
    // Para consistência, o ideal seria o adaptador ter fetchSingleDocument.
    // Mas por enquanto, usaremos a lógica existente adaptada.
    const { clientId, dispatcher } = ctx;

    const client = await db.client.findUniqueOrThrow({
      where: { id: clientId },
      select: {
        cnpj: true,
        configuration: { select: { ufPrincipal: true } }
      },
    });

    const uf = client.configuration?.ufPrincipal || 'PE';
    const endpoint = resolveEndpoint('DIST_DFE', this.ambiente === 1 ? 'producao' : 'homologacao');
    const soapBody = SefazSoapBuilder.buildConsChNFe({
      cnpj: client.cnpj, uf,
      chave, ambiente: this.ambiente,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const urlObj = new URL(endpoint);
      const response = await dispatcher.request({
        method: 'POST',
        origin: urlObj.origin,
        path: urlObj.pathname,
        signal: controller.signal,
        headers: {
          'Content-Type': `application/soap+xml;charset=UTF-8;action="${SOAP_ACTION_DIST}"`,
          'SOAPAction': `"${SOAP_ACTION_DIST}"`,
        },
        body: soapBody,
      });

      const bodyXml = await response.body.text();
      const parsed = new XMLParser({ ignoreAttributes: false }).parse(bodyXml);
      const retDist = parsed?.['soap:Envelope']?.['soap:Body']?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt;
      
      const docZip = retDist?.loteDistDFeInt?.docZip;
      if (!docZip) return null;

      const xmlGzip = typeof docZip === 'string' ? docZip : (docZip['#text'] ?? docZip._text ?? '');
      if (!xmlGzip) return null;

      const compressed = Buffer.from(xmlGzip, 'base64');
      const xmlBuffer = await gunzip(compressed);
      return xmlBuffer.toString('utf8');
    } catch (err) {
      console.error('[SefazCapture] Erro no downloadXmlCompleto:', err);
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class SefazHttpError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message); this.name = 'SefazHttpError';
  }
}

export class SefazSoapFaultError extends Error {
  constructor(message: string) {
    super(message); this.name = 'SefazSoapFaultError';
  }
}
