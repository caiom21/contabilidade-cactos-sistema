import zlib from 'node:zlib';
import https        from 'node:https';
import { XMLParser } from 'fast-xml-parser';
import { prisma as db }  from '@/lib/db';
import { BaseCaptureEngine }   from '@/lib/capture/BaseCaptureEngine';
import { logCertificateEvent } from '@/certificates/certificate-events';
import { runCactosAudit }      from '@/audit/run-cactos-audit';
import { NsuTrackerService }   from '@/sefaz/NsuTrackerService';
import { ADN_ENDPOINTS, ADN_STATUS } from './constants/adn-status';
import { fiscalParser }        from '@/lib/parser/factory';

/**
 * @since v12.0 — NfseCaptureService
 * Handles capture of NFS-e from the National Environment (adn.nfse.gov.br).
 * Uses mTLS via BaseCaptureEngine.
 */
export class NfseCaptureService extends BaseCaptureEngine {
  private readonly xmlParser: XMLParser;
  private readonly nsuTracker: NsuTrackerService;

  constructor() {
    super();
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
    });
    this.nsuTracker = new NsuTrackerService();
  }

  /**
   * Main entry point for NFSe capture.
   */
  async captureForClient(clientId: string): Promise<any> {
    return this.withClientCertificate(clientId, async ({ dispatcher, certificateId, httpsAgent }) => {
      const startTime = Date.now();
      
      const client = await db.client.findUniqueOrThrow({
        where: { id: clientId },
        select: { cnpj: true, responsibleUserId: true },
      });

      const ultimoNsu = await this.nsuTracker.getLastNsu(clientId, 'NFSE');
      const result = {
        clientId,
        downloaded: 0,
        skipped: 0,
        errors: 0,
        lastNsu: ultimoNsu,
        durationMs: 0,
      };

      let nsuAtual = ultimoNsu;
      let continuar = true;

      try {
        while (continuar) {
          const retorno = await this.callNationalRestApi(client.cnpj, nsuAtual, dispatcher);

          if (retorno.cStat === ADN_STATUS.SEM_DOCUMENTOS) {
            continuar = false;
            break;
          }

          if (retorno.cStat !== ADN_STATUS.DOCUMENTOS_ENCONTRADOS) {
            throw new Error(`ADN retornou status inesperado: ${retorno.cStat} — ${retorno.xMotivo}`);
          }

          for (const doc of retorno.docs) {
            try {
              await this.processDocument(doc, clientId, client.responsibleUserId, result);
            } catch (docErr) {
              console.error('[NfseCapture] Erro ao processar documento:', docErr);
              result.errors++;
            }
          }

          nsuAtual  = retorno.ultNSU;
          continuar = retorno.ultNSU !== retorno.maxNSU && retorno.docs.length > 0;
          await this.nsuTracker.updateLastNsu(clientId, nsuAtual, 'NFSE');
        }

      } catch (error: any) {
        console.error('[NfseCapture] Error:', error);
        (result as any).errorMessage = error.message;
        result.errors++;
      }

      result.durationMs = Date.now() - startTime;
      result.lastNsu = nsuAtual;

      await logCertificateEvent({
        certificateId,
        clientId,
        action: 'NFSE_CAPTURE_COMPLETED',
        performedBy: 'SYSTEM',
        success: result.errors === 0,
        details: result as any,
      });

      return result;
    });
  }

  private async callNationalRestApi(cnpj: string, nsuUltimo: string, dispatcher: any, ambiente: 1 | 2 = 1): Promise<any> {
    const baseUrl = ambiente === 1 ? ADN_ENDPOINTS.PRODUCAO : ADN_ENDPOINTS.HOMOLOGACAO;
    const url = `${baseUrl}/${nsuUltimo}`;
    const urlObj = new URL(url);

    const response = await dispatcher.request({
      method: 'GET',
      origin: urlObj.origin,
      path:   urlObj.pathname + urlObj.search,
      headers: {
        'Accept': 'application/json',
      },
    });

    if (response.statusCode && response.statusCode >= 400) {
      const bodyStr = await response.body.text().catch(() => '');
      
      // ADN REST returns 404 when no documents are found
      if (response.statusCode === 404 && bodyStr.includes('NENHUM_DOCUMENTO_LOCALIZADO')) {
        return { cStat: ADN_STATUS.SEM_DOCUMENTOS, docs: [] };
      }

      throw new Error(`[NfseCapture] HTTP Error ${response.statusCode}: ${bodyStr.slice(0, 300)}`);
    }

    const jsonResponse = await response.body.json();
    
    // O ADN REST retorna campos no padrão camelCase ou conforme especificado na documentação da Receita
    return {
      cStat: jsonResponse.cStat?.toString(),
      xMotivo: jsonResponse.xMotivo,
      ultNSU: jsonResponse.ultNSU?.toString(),
      maxNSU: jsonResponse.maxNSU?.toString(),
      // Documentos vêm no campo lote.docZip
      docs: Array.isArray(jsonResponse.lote?.docZip) 
        ? jsonResponse.lote.docZip 
        : (jsonResponse.lote?.docZip ? [jsonResponse.lote.docZip] : []),
    };
  }

  private async processDocument(doc: any, clientId: string, uploadedById: string, result: any): Promise<void> {
    const base64Content = typeof doc === 'string' ? doc : doc?.['#text'];
    if (!base64Content) return;

    // Decompressão Gzip (padrão ADN)
    const compressedBuffer = Buffer.from(base64Content, 'base64');
    const xmlBuffer = zlib.gunzipSync(compressedBuffer);
    const xmlString = xmlBuffer.toString('utf8');

    
    const parsed = fiscalParser.parse(xmlString);
    if (parsed.type !== 'NFSe') {
      result.skipped++;
      return;
    }

    const exists = await db.document.findUnique({
      where: { nfseAccessKey: parsed.accessKey },
      select: { id: true },
    });

    if (exists) {
      result.skipped++;
      return;
    }

    const document = await db.document.create({
      data: {
        clientId,
        uploadedById,
        fileName:      `nfse-${parsed.accessKey}.xml`,
        fileSize:      xmlString.length,
        mimeType:      'application/xml',
        storagePath:   `ADN/${clientId}/nfse-${parsed.accessKey}.xml`,
        documentType:  'NF',
        nfseAccessKey: parsed.accessKey,
        dpsId:         parsed.rawJson?.infNFSe?.DPS?.infDPS?.Id || null,
        fiscalType:    'NFSE',
        parseStatus:   'completed',
        auditStatus:   'pending',
        rawXml:        xmlString,
        totalValue:    parsed.financials.totalValue,
        vIss:          parsed.financials.vIss,
        issAliquota:   BigInt(Math.round((parsed.financials.aliqIcmsRef || 0) * 100)),
        vIssRetido:    parsed.financials.vIssRetido,
        vPisRetido:    parsed.financials.vPisRetido,
        vCofinsRetido: parsed.financials.vCofinsRetido,
        vCsllRetido:   parsed.financials.vCsllRetido,
        vIrRetido:     parsed.financials.vIrRetido,
        vInssRetido:   parsed.financials.vInssRetido,
      },
    });

    // Trigger Audit
    await runCactosAudit(document.id, clientId);
    result.downloaded++;
  }
}
