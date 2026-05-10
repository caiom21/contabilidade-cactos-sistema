import https        from 'node:https';
import zlib         from 'node:zlib';
import { promisify } from 'node:util';
import { XMLParser } from 'fast-xml-parser';
import { prisma as db }  from '@/lib/db';
import { SefazSoapBuilder }    from './soap/SefazSoapBuilder';
import { resolveEndpoint, SOAP_ACTION } from './constants/endpoints';
import { parseNFeXML }         from '@/xml-parser/parseNFeXML';
import { runCactosAudit }      from '@/audit/run-cactos-audit';
import { NsuTrackerService }   from './NsuTrackerService';
import { logCertificateEvent } from '@/certificates/certificate-events';
import { BaseCaptureEngine }   from '@/lib/capture/BaseCaptureEngine';

const gunzip = promisify(zlib.gunzip);

// ── Tipos ─────────────────────────────────────────────────────────
export interface CaptureResult {
  clientId:    string;
  downloaded:  number;
  skipped:     number;
  errors:      number;
  auditedAuto: number;
  lastNsu:     string;
  durationMs:  number;
}

interface SefazRetDoc {
  schema:  string;    // ex: "procNFe_v4.00"
  chNFe?:  string;    // chave de acesso (quando disponível no resumo)
  xmlGzip: string;    // base64 do XML comprimido em gzip
}

interface RetDistDFe {
  cStat:    string;   // "138" = documentos encontrados, "137" = sem documentos
  xMotivo:  string;
  ultNSU:   string;   // último NSU retornado pelo SEFAZ
  maxNSU:   string;   // NSU máximo disponível
  docs:     SefazRetDoc[];
}

const SEFAZ_STATUS = {
  DOCUMENTOS_ENCONTRADOS: '138',
  SEM_DOCUMENTOS:         '137',
  SERVICO_PARALISO:       '108',
  SERVICO_EM_OPERACAO:    '107',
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
      ignoreAttributes:    false,
      attributeNamePrefix: '@_',
      parseTagValue:       true,
      trimValues:          true,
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
        where:  { id: clientId },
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

      const nsuTracker  = new NsuTrackerService();
      const ultimoNsu   = await nsuTracker.getLastNsu(clientId);
      const endpoint    = resolveEndpoint(uf, this.ambiente === 1 ? 'producao' : 'homologacao');

      let nsuAtual = ultimoNsu;
      let continuar = true;

      try {
        while (continuar) {
          const soapBody = SefazSoapBuilder.buildDistDFe({
            cnpj:      client.cnpj,
            uf:        uf,
            nsuUltimo: nsuAtual,
            ambiente:  this.ambiente,
          });

          const retorno = await this.callSefazWebService(endpoint, soapBody, dispatcher);

          if (retorno.cStat === SEFAZ_STATUS.SEM_DOCUMENTOS) {
            continuar = false;
            break;
          }

          if (retorno.cStat !== SEFAZ_STATUS.DOCUMENTOS_ENCONTRADOS) {
            throw new Error(
              `SEFAZ retornou status inesperado: ${retorno.cStat} — ${retorno.xMotivo}`
            );
          }

          for (const doc of retorno.docs) {
            try {
              const ctx = { clientId, certificateId, httpsAgent, dispatcher, pfxBuffer, pfxPassword };
              await this.processDocument(doc, ctx, result, uploadedById);
            } catch (docErr) {
              console.error('[SefazCapture] Erro ao processar documento:', docErr);
              result.errors++;
            }
          }

          nsuAtual  = retorno.ultNSU;
          continuar = retorno.ultNSU !== retorno.maxNSU && retorno.docs.length > 0;
          await nsuTracker.updateLastNsu(clientId, retorno.ultNSU);
        }
      } catch (mainErr: any) {
        console.error('[SefazCapture] Erro fatal no loop:', mainErr);
        (result as any).errorMessage = mainErr.message;
        result.errors++;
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

  private async processDocument(
    doc:          SefazRetDoc,
    ctx:          import('../lib/capture/BaseCaptureEngine').CaptureContext,
    result:       CaptureResult,
    uploadedById: string,
  ): Promise<void> {
    const { clientId, dispatcher } = ctx;
    const compressed = Buffer.from(doc.xmlGzip, 'base64');
    const xmlBuffer  = await gunzip(compressed);
    const xmlString  = xmlBuffer.toString('utf8');

    const chaveMatch = xmlString.match(/chNFe[^>]*>(\d{44})</);
    const chave      = doc.chNFe ?? chaveMatch?.[1];

    if (!chave || chave.replace(/\D/g, '').length !== 44) {
      result.skipped++;
      return;
    }

    const accessKey = chave.replace(/\D/g, '');
    const exists = await db.document.findUnique({
      where: { nfeAccessKey: accessKey },
      select: { id: true },
    });
    if (exists) { result.skipped++; return; }

    const isNFeCompleta = doc.schema.startsWith('procNFe');
    const isResumo      = doc.schema.startsWith('resNFe');

    if (!isNFeCompleta && !isResumo) {
      result.skipped++;
      return;
    }

    const xmlFinal = isNFeCompleta
      ? xmlString
      : await this.downloadXmlCompleto(chave, ctx);

    if (!xmlFinal) { result.errors++; return; }

    const fileSize = Buffer.byteLength(xmlFinal, 'utf8');

    const document = await db.document.create({
      data: {
        clientId,
        nfeAccessKey:  accessKey,
        parseStatus:   'pending',
        auditStatus:   'pending',
        isReviewed:    false,
        sourceType:    'SEFAZ_CAPTURE',
        rawXml:        xmlFinal,
        fileName:      `${chave}-procNFe.xml`,
        fileSize,
        mimeType:      'application/xml',
        storagePath:   `sefaz/capture/${clientId}/${chave}-procNFe.xml`,
        documentType:  'NF',
        uploadedById,
      },
    });

    result.downloaded++;

    try {
      await parseNFeXML(xmlFinal, document.id, clientId);
      await runCactosAudit(document.id, clientId);
      result.auditedAuto++;
    } catch (pipelineErr) {
      console.error(`[SefazCapture] Pipeline falhou para ${chave}:`, pipelineErr);
    }
  }

  private async downloadXmlCompleto(
    chave: string,
    ctx:   import('../lib/capture/BaseCaptureEngine').CaptureContext,
  ): Promise<string | null> {
    const { clientId, dispatcher } = ctx;
    
    const client = await db.client.findUniqueOrThrow({
      where: { id: clientId }, 
      select: { 
        cnpj: true,
        configuration: { select: { ufPrincipal: true } }
      },
    });
    
    const uf = client.configuration?.ufPrincipal || 'PE';
    const endpoint = resolveEndpoint(uf, this.ambiente === 1 ? 'producao' : 'homologacao');
    const soapBody = SefazSoapBuilder.buildConsChNFe({
      cnpj: client.cnpj, uf,
      chave, ambiente: this.ambiente,
    });

    const retorno = await this.callSefazWebService(endpoint, soapBody, dispatcher);
    if (retorno.docs.length === 0) return null;

    const compressed = Buffer.from(retorno.docs[0].xmlGzip, 'base64');
    const xmlBuffer  = await gunzip(compressed);
    return xmlBuffer.toString('utf8');
  }

  private async callSefazWebService(
    endpoint:   string,
    soapBody:   string,
    dispatcher: any,
  ): Promise<RetDistDFe> {
    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 30_000);

    try {
      const urlObj = new URL(endpoint);
      const response = await dispatcher.request({
        method:  'POST',
        origin:  urlObj.origin,
        path:    urlObj.pathname,
        signal:  controller.signal,
        headers: {
          'Content-Type': `application/soap+xml;charset=UTF-8;action="${SOAP_ACTION}"`,
          'SOAPAction':   `"${SOAP_ACTION}"`,
          'User-Agent':   `Cactos/11.0 Node.js/${process.version}`,
        },
        body: soapBody,
      });

      if (response.statusCode && response.statusCode >= 400) {
        const body = await response.body.text().catch(() => '');
        throw new SefazHttpError(`SEFAZ HTTP ${response.statusCode}: ${body.slice(0, 500)}`, response.statusCode);
      }

      return this.parseSoapResponse(await response.body.text());
    } finally {
      clearTimeout(timeout);
    }
  }

  private parseSoapResponse(xml: string): RetDistDFe {
    const parsed = this.xmlParser.parse(xml);
    const body = parsed?.['soap:Envelope']?.['soap:Body']
      ?? parsed?.['S:Envelope']?.['S:Body']
      ?? parsed?.['soapenv:Envelope']?.['soapenv:Body'];

    if (!body) {
      if (xml.includes('soap:Fault') || xml.includes('S:Fault')) {
        const faultMatch = xml.match(/<faultstring[^>]*>([^<]+)</);
        throw new SefazSoapFaultError(faultMatch?.[1] ?? 'SOAP Fault desconhecido');
      }
      throw new Error('[SefazCapture] Envelope SOAP inválido na resposta do SEFAZ.');
    }

    const ret = body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt ?? body?.retDistDFeInt;
    if (!ret) throw new Error('[SefazCapture] retDistDFeInt não encontrado na resposta SOAP.');

    const docs: SefazRetDoc[] = [];
    const rawDocs = Array.isArray(ret.loteDistDFeInt?.docZip)
      ? ret.loteDistDFeInt.docZip
      : ret.loteDistDFeInt?.docZip ? [ret.loteDistDFeInt.docZip] : [];

    for (const d of rawDocs) {
      const schema  = d['@_schema'] ?? d['@schema'] ?? '';
      const xmlGzip = typeof d === 'string' ? d : (d['#text'] ?? d._text ?? '');
      if (xmlGzip) docs.push({ schema, xmlGzip });
    }

    return {
      cStat:   String(ret.cStat ?? ''),
      xMotivo: String(ret.xMotivo ?? ''),
      ultNSU:  String(ret.ultNSU ?? '0').padStart(15, '0'),
      maxNSU:  String(ret.maxNSU ?? '0').padStart(15, '0'),
      docs,
    };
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
