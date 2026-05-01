import https        from 'node:https';
import zlib         from 'node:zlib';
import { promisify } from 'node:util';
import { XMLParser } from 'fast-xml-parser';
import { db }        from '@/lib/db';
import { decryptPayload, decryptToString, inspectCertificate } from '@/certificates/certificate.service';
import { SefazSoapBuilder }    from './soap/SefazSoapBuilder';
import { resolveEndpoint, SOAP_ACTION } from './constants/endpoints';
// Assume those two might exist or will be mocked/stubbed if they do not yet exist.
import { parseNFeXML }         from '@/xml-parser/parseNFeXML';
import { runCactosAudit }      from '@/audit/run-cactos-audit';
import { NsuTrackerService }   from './NsuTrackerService';
import { logCertificateEvent } from '@/certificates/certificate-events';
import { withRetry }           from '@/lib/retry';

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

// ── Constantes de status SEFAZ ─────────────────────────────────────
const SEFAZ_STATUS = {
  DOCUMENTOS_ENCONTRADOS: '138',
  SEM_DOCUMENTOS:         '137',
  SERVICO_PARALISO:       '108',
  SERVICO_EM_OPERACAO:    '107',
} as const;

// ── Serviço principal ──────────────────────────────────────────────

export class SefazCaptureService {
  private readonly xmlParser: XMLParser;
  private readonly ambiente: 1 | 2;

  constructor() {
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
   * Executa o ciclo completo: captura → parse → auditoria.
   */
  async captureForClient(clientId: string): Promise<CaptureResult> {
    const startTime = Date.now();
    const result: CaptureResult = {
      clientId, downloaded: 0, skipped: 0,
      errors: 0, auditedAuto: 0, lastNsu: '0',
      durationMs: 0,
    };

    // ── 1. Carregar certificado do banco ──────────────────────────
    const cert = await db.digitalCertificate.findUniqueOrThrow({
      where: { clientId },
    });

    // ── 2. Validar expiração ANTES de descriptografar ─────────────
    if (cert.expiryDate < new Date()) {
      throw new Error(
        `[SefazCapture] Certificado A1 do cliente ${clientId} está EXPIRADO ` +
        `(venceu em ${cert.expiryDate.toISOString()}). ` +
        `Impossível capturar. Renovar o certificado no onboarding.`
      );
    }

    // ── 3. Carregar dados do cliente ──────────────────────────────
    const client = await db.client.findUniqueOrThrow({
      where:  { id: clientId },
      select: { cnpj: true, uf: true, nomeRazaoSocial: true },
    });

    // ── 4. Descriptografar em memória ─────────────────────────────
    let pfxBuffer:   Buffer | null = null;
    let pfxPassword: string        = '';

    try {
      pfxBuffer   = decryptPayload(cert.encryptedFile);
      pfxPassword = decryptToString(cert.encryptedPassword);

      // Validar integridade do .pfx descriptografado
      const certInfo = inspectCertificate(pfxBuffer, pfxPassword);

      if (certInfo.isExpired) {
        throw new Error(`Certificado A1 expirado: ${certInfo.expiryDate.toISOString()}`);
      }

      await logCertificateEvent({
        certificateId: cert.id, clientId,
        action:  'SEFAZ_CAPTURE_STARTED',
        performedBy: 'SYSTEM',
        success: true,
        details: {
          cn:            certInfo.cn,
          daysRemaining: certInfo.daysRemaining,
          ambiente:      this.ambiente === 1 ? 'producao' : 'homologacao',
        },
      });

      // ── 5. Criar agente HTTPS com mTLS ────────────────────────
      // ATENÇÃO: Um agente por cliente — nunca reutilizar entre tenants
      const httpsAgent = new https.Agent({
        pfx:                pfxBuffer,
        passphrase:         pfxPassword,
        rejectUnauthorized: true,   // NUNCA false em produção
        timeout:            30_000, // 30s
      });

      // ── 6. Buscar NSU atual ────────────────────────────────────
      const nsuTracker  = new NsuTrackerService();
      const ultimoNsu   = await nsuTracker.getLastNsu(clientId);
      const endpoint    = resolveEndpoint(client.uf, this.ambiente === 1 ? 'producao' : 'homologacao');

      // ── 7. Loop de coleta (processa páginas até esgotar) ───────
      let nsuAtual = ultimoNsu;
      let continuar = true;

      while (continuar) {
        const soapBody = SefazSoapBuilder.buildDistDFe({
          cnpj:      client.cnpj,
          uf:        client.uf,
          nsuUltimo: nsuAtual,
          ambiente:  this.ambiente,
        });

        const retorno = await withRetry(
          () => this.callSefazWebService(endpoint, soapBody, httpsAgent),
          {
            maxAttempts: 3,
            baseDelayMs: 2000,
            shouldRetry: (err) => err instanceof SefazHttpError && err.statusCode >= 500,
          }
        );

        if (retorno.cStat === SEFAZ_STATUS.SEM_DOCUMENTOS) {
          continuar = false;
          break;
        }

        if (retorno.cStat !== SEFAZ_STATUS.DOCUMENTOS_ENCONTRADOS) {
          throw new Error(
            `SEFAZ retornou status inesperado: ${retorno.cStat} — ${retorno.xMotivo}`
          );
        }

        // ── 8. Processar cada documento retornado ─────────────
        for (const doc of retorno.docs) {
          try {
            await this.processDocument(doc, clientId, result);
          } catch (docErr) {
            console.error('[SefazCapture] Erro ao processar documento:', docErr);
            result.errors++;
          }
        }

        // Atualizar NSU para a próxima página
        nsuAtual  = retorno.ultNSU;
        continuar = retorno.ultNSU !== retorno.maxNSU && retorno.docs.length > 0;

        // Persistir NSU após cada página para retomada segura
        await nsuTracker.updateLastNsu(clientId, retorno.ultNSU);
      }

      result.lastNsu = nsuAtual;

      await logCertificateEvent({
        certificateId: cert.id, clientId,
        action: 'SEFAZ_CAPTURE_COMPLETED',
        performedBy: 'SYSTEM', success: true,
        details: result as unknown as Record<string, unknown>,
      });

    } finally {
      // ── ZEROIZAÇÃO GARANTIDA — mesmo em exceção ───────────────
      if (pfxBuffer) {
        pfxBuffer.fill(0);
        pfxBuffer = null;
      }
      pfxPassword = '';
      // Forçar GC hint (não garante, mas ajuda)
      if (global.gc) global.gc();
    }

    result.durationMs = Date.now() - startTime;
    return result;
  }

  // ── Métodos privados ──────────────────────────────────────────────

  /**
   * Processa um único documento retornado pelo SEFAZ.
   * Detecta tipo (procNFe, resNFe, etc.) e age adequadamente.
   */
  private async processDocument(
    doc:      SefazRetDoc,
    clientId: string,
    result:   CaptureResult,
  ): Promise<void> {

    // Descomprimir o XML (base64 → gzip → XML string)
    const compressed = Buffer.from(doc.xmlGzip, 'base64');
    const xmlBuffer  = await gunzip(compressed);
    const xmlString  = xmlBuffer.toString('utf8');

    // Extrair chave de acesso do XML se não veio no resumo
    const chaveMatch = xmlString.match(/chNFe[^>]*>(\d{44})</);
    const chave      = doc.chNFe ?? chaveMatch?.[1];

    if (!chave || chave.replace(/\D/g, '').length !== 44) {
      console.warn('[SefazCapture] Documento sem chave de acesso válida, ignorando.');
      result.skipped++;
      return;
    }

    // Ignorar documentos já existentes (anti-duplicidade)
    const exists = await db.document.findUnique({
      where: { nfeAccessKey: chave.replace(/\D/g, '') },
      select: { id: true },
    });
    if (exists) { result.skipped++; return; }

    // Aceitar apenas XML de NF-e autorizada (procNFe) ou resumo (resNFe)
    const isNFeCompleta = doc.schema.startsWith('procNFe');
    const isResumo      = doc.schema.startsWith('resNFe');

    if (!isNFeCompleta && !isResumo) {
      // Evento, CT-e ou outro documento — ignorar por ora
      result.skipped++;
      return;
    }

    // Para resumos, buscar o XML completo
    const xmlFinal = isNFeCompleta
      ? xmlString
      : await this.downloadXmlCompleto(chave, clientId);

    if (!xmlFinal) { result.errors++; return; }

    // Obter filesize
    const fileSize = Buffer.byteLength(xmlFinal, 'utf8');

    // Criar documento no banco
    const document = await db.document.create({
      data: {
        clientId,
        nfeAccessKey:  chave.replace(/\D/g, ''),
        parseStatus:   'pending',
        auditStatus:   'pending',
        isReviewed:    false,
        sourceType:    'SEFAZ_CAPTURE',
        rawXml:        xmlFinal, // armazenar XML bruto para reprocessamento
        // Adicionando os campos obrigatorios do model Document:
        fileName:      `${chave}-procNFe.xml`,
        fileSize,
        mimeType:      'application/xml',
        storagePath:   `sefaz/capture/${clientId}/${chave}-procNFe.xml`,
        documentType:  'NF', // legacy mas obrigatorio
        uploadedById:  '00000000-0000-0000-0000-000000000000', // Assumindo id de sistema, vai precisar ajustar se houver restrição
      },
    });

    result.downloaded++;

    // Pipeline: Parser → Motor → Auditoria
    try {
      await parseNFeXML(xmlFinal, document.id, clientId);
      await runCactosAudit(document.id, clientId);
      result.auditedAuto++;
    } catch (pipelineErr) {
      console.error(
        `[SefazCapture] Pipeline falhou para ${chave}:`, pipelineErr
      );
      // Nota criada mas não auditada — status 'pending' para revisão manual
    }
  }

  /**
   * Executa a chamada HTTP SOAP ao WebService do SEFAZ com mTLS.
   */
  private async callSefazWebService(
    endpoint:   string,
    soapBody:   string,
    httpsAgent: https.Agent,
  ): Promise<RetDistDFe> {
    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 30_000);

    let responseText = '';

    try {
      const { Agent } = await import('undici');
      const response = await fetch(endpoint, {
        method:  'POST',
        signal:  controller.signal,
        // @ts-expect-error — Node.js 20 fetch suporta agent via dispatcher
        dispatcher: new Agent({
          connect: {
            pfx:                (httpsAgent as unknown as { options: { pfx: Buffer } }).options.pfx,
            passphrase:         (httpsAgent as unknown as { options: { passphrase: string } }).options.passphrase,
            rejectUnauthorized: true,
          },
        }),
        headers: {
          'Content-Type': 'application/soap+xml;charset=UTF-8',
          'SOAPAction':   SOAP_ACTION,
          'User-Agent':   `Cactos/11.0 Node.js/${process.version}`,
        },
        body: soapBody,
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new SefazHttpError(
          `SEFAZ HTTP ${response.status}: ${body.slice(0, 500)}`,
          response.status,
        );
      }

      responseText = await response.text();

    } finally {
      clearTimeout(timeout);
    }

    return this.parseSoapResponse(responseText);
  }

  /**
   * Faz o download do XML completo de uma NF-e pela chave de acesso.
   * Necessário para documentos recebidos como resumo (resNFe).
   */
  private async downloadXmlCompleto(
    chave:    string,
    clientId: string,
  ): Promise<string | null> {
    const cert = await db.digitalCertificate.findUniqueOrThrow({
      where: { clientId },
    });
    const client = await db.client.findUniqueOrThrow({
      where: { id: clientId }, select: { cnpj: true, uf: true },
    });

    let pfxBuffer: Buffer | null = null;
    let pfxPassword = '';

    try {
      pfxBuffer   = decryptPayload(cert.encryptedFile);
      pfxPassword = decryptToString(cert.encryptedPassword);

      const httpsAgent = new https.Agent({
        pfx: pfxBuffer, passphrase: pfxPassword, rejectUnauthorized: true,
      });

      const endpoint = resolveEndpoint(
        client.uf, this.ambiente === 1 ? 'producao' : 'homologacao'
      );
      const soapBody = SefazSoapBuilder.buildConsChNFe({
        cnpj: client.cnpj, uf: client.uf,
        chave, ambiente: this.ambiente,
      });

      const retorno = await this.callSefazWebService(endpoint, soapBody, httpsAgent);

      if (retorno.docs.length === 0) return null;

      const compressed = Buffer.from(retorno.docs[0].xmlGzip, 'base64');
      const xmlBuffer  = await gunzip(compressed);
      return xmlBuffer.toString('utf8');

    } finally {
      if (pfxBuffer) { pfxBuffer.fill(0); pfxBuffer = null; }
      pfxPassword = '';
    }
  }

  /**
   * Parseia o envelope SOAP de retorno do SEFAZ.
   * Extrai cStat, ultNSU, maxNSU e array de documentos.
   */
  private parseSoapResponse(xml: string): RetDistDFe {
    const parsed = this.xmlParser.parse(xml);

    const body = parsed?.['soap:Envelope']?.['soap:Body']
      ?? parsed?.['S:Envelope']?.['S:Body']
      ?? parsed?.['soapenv:Envelope']?.['soapenv:Body'];

    if (!body) {
      // Tentar parsear como fault SOAP
      if (xml.includes('soap:Fault') || xml.includes('S:Fault')) {
        const faultMatch = xml.match(/<faultstring[^>]*>([^<]+)</);
        throw new SefazSoapFaultError(faultMatch?.[1] ?? 'SOAP Fault desconhecido');
      }
      throw new Error('[SefazCapture] Envelope SOAP inválido na resposta do SEFAZ.');
    }

    // Navegar na estrutura retDistDFeInt (varia com namespace)
    const ret =
      body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt
      ?? body?.retDistDFeInt;

    if (!ret) {
      throw new Error('[SefazCapture] retDistDFeInt não encontrado na resposta SOAP.');
    }

    const docs: SefazRetDoc[] = [];
    const rawDocs = Array.isArray(ret.loteDistDFeInt?.docZip)
      ? ret.loteDistDFeInt.docZip
      : ret.loteDistDFeInt?.docZip
        ? [ret.loteDistDFeInt.docZip]
        : [];

    for (const d of rawDocs) {
      const schema  = d['@_schema'] ?? d['@schema'] ?? '';
      const xmlGzip = typeof d === 'string' ? d : (d['#text'] ?? d._text ?? '');
      if (xmlGzip) {
        docs.push({ schema, xmlGzip });
      }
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

// ── Erros customizados ─────────────────────────────────────────────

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
