import axios, { AxiosInstance } from 'axios';
import https from 'node:https';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { XMLParser } from 'fast-xml-parser';
import { NFeDistributionProvider } from '../../../domain/nfe/ports/NFeDistributionProvider';
import { NFeDistributionParams, NFeDistributionResult, NFeDocument } from '../../../domain/nfe/entities/nfe-document.entity';
import { SefazRetDistDFeIntSchema } from '../schemas/sefaz-response.schema';
import { SefazSoapBuilder } from '../../../sefaz/soap/SefazSoapBuilder';
import { resolveEndpoint, SOAP_ACTION } from '../../../sefaz/constants/endpoints';

const gunzip = promisify(zlib.gunzip);

export class SefazDFeAdapter implements NFeDistributionProvider {
  private readonly xmlParser: XMLParser;

  constructor() {
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      parseTagValue: true,
      trimValues: true,
      isArray: (tagName) => ['docZip', 'detEvento'].includes(tagName),
    });
  }

  async fetchDistribution(
    params: NFeDistributionParams,
    certificate: { pfx: Buffer; password: string }
  ): Promise<NFeDistributionResult> {
    const { cnpj, uf, lastNsu, ambiente } = params;
    const endpoint = resolveEndpoint(uf, ambiente === 1 ? 'producao' : 'homologacao');

    const soapBody = SefazSoapBuilder.buildDistDFe({
      cnpj,
      uf,
      nsuUltimo: lastNsu,
      ambiente,
    });

    const httpsAgent = new https.Agent({
      pfx: certificate.pfx,
      passphrase: certificate.password,
      rejectUnauthorized: false,
    });

    const client: AxiosInstance = axios.create({
      httpsAgent,
      headers: {
        'Content-Type': `application/soap+xml;charset=UTF-8;action="${SOAP_ACTION}"`,
        'SOAPAction': `"${SOAP_ACTION}"`,
      },
      timeout: 30000,
    });

    try {
      const response = await client.post(endpoint, soapBody);
      return await this.parseSoapResponse(response.data);
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        throw new Error(`[SefazAdapter] HTTP ${error.response?.status}: ${error.message}`);
      }
      throw error;
    }
  }

  private async parseSoapResponse(xml: string): Promise<NFeDistributionResult> {
    const parsed = this.xmlParser.parse(xml);
    const body = parsed?.['soap:Envelope']?.['soap:Body']
      ?? parsed?.['S:Envelope']?.['S:Body']
      ?? parsed?.['soapenv:Envelope']?.['soapenv:Body'];

    if (!body) throw new Error('[SefazAdapter] Envelope SOAP inválido.');

    const retRaw = body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt ?? body?.retDistDFeInt;
    if (!retRaw) throw new Error('[SefazAdapter] retDistDFeInt não encontrado.');

    // Validar com Zod
    const ret = SefazRetDistDFeIntSchema.parse(retRaw);

    const documents: NFeDocument[] = [];
    const docZips = ret.loteDistDFeInt?.docZip;
    const rawDocs = Array.isArray(docZips) ? docZips : docZips ? [docZips] : [];

    for (const d of rawDocs) {
      const schema = d['@_schema'] ?? d['@schema'] ?? '';
      const xmlGzip = d['#text'] ?? d._text ?? (typeof d === 'string' ? d : '');

      if (!xmlGzip) continue;

      const compressed = Buffer.from(xmlGzip, 'base64');
      const xmlBuffer = await gunzip(compressed);
      const xmlString = xmlBuffer.toString('utf8');

      // Identificar tipo
      let type: NFeDocument['type'] = 'resNFe';
      if (schema.startsWith('procNFe')) type = 'procNFe';
      else if (schema.startsWith('resNFe')) type = 'resNFe';
      else if (schema.startsWith('procEvento')) type = 'procEventoNFe';

      // Extrair chave (tentativa simples via regex para a entidade)
      const chaveMatch = xmlString.match(/chNFe[^>]*>(\d{44})</);
      const accessKey = chaveMatch?.[1] || '';

      documents.push({
        accessKey,
        xml: xmlString,
        schema,
        type,
      });
    }

    return {
      cStat: String(ret.cStat),
      xMotivo: ret.xMotivo,
      ultNSU: String(ret.ultNSU),
      maxNSU: String(ret.maxNSU),
      documents,
    };
  }
}
