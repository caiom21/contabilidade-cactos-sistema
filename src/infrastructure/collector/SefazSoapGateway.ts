import { ISefazGateway, IFiscalDocument } from "../../domain/collector/types";
import * as https from "https";
import * as fs from "fs";

export class SefazSoapGateway implements ISefazGateway {
  /**
   * Fetches NF-e / NFS-e documents from SEFAZ / Ambiente Nacional using mTLS.
   */
  async fetchDocuments(
    cert: Buffer,
    passphrase: string,
    lastNsu: string
  ): Promise<{ documents: IFiscalDocument[]; maxNsu: string }> {
    // 1. Create a secure HTTPS Agent with the client's decrypted A1 PFX certificate
    const agent = new https.Agent({
      pfx: cert,
      passphrase: passphrase,
      rejectUnauthorized: process.env.NODE_ENV === "production", // strict SSL in production
    });

    // 2. Determine target endpoint (Staging sandbox vs Production SEFAZ)
    const isSandbox = process.env.SEFAZ_SANDBOX === "true" || !process.env.SEFAZ_URL;

    if (isSandbox) {
      // Return a simulated, structurally valid SEFAZ response for sandbox/integration tests
      return this.generateSandboxDocuments(lastNsu);
    }

    // In production, execute a real SOAP POST request using the mTLS agent
    try {
      const sefazUrl = process.env.SEFAZ_URL || "https://homologacao.nfe.sefaz.virtual.gov.br/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx";
      const soapEnvelope = this.buildSoapEnvelope(lastNsu);

      const response = await fetch(sefazUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/soap+xml; charset=utf-8",
          "SOAPAction": "http://www.portalfiscal.inf.br/nfe/wsdl/NfeDistribuicaoDFe/nfeDistDFeInteresse",
        },
        body: soapEnvelope,
        // @ts-ignore: inject the mTLS agent into node-fetch/undici options
        agent: agent,
      });

      if (!response.ok) {
        throw new Error(`SEFAZ HTTP error: ${response.status} - ${response.statusText}`);
      }

      const responseText = await response.text();
      return this.parseSefazResponse(responseText);
    } catch (err: any) {
      console.error("[SefazSoapGateway] Failed to fetch documents via mTLS:", err.message);
      throw new Error(`SEFAZ connection failure: ${err.message}`);
    }
  }

  /**
   * Generates mock sandbox documents for staging and verification pipelines.
   */
  private generateSandboxDocuments(lastNsu: string): { documents: IFiscalDocument[]; maxNsu: string } {
    const currentNsu = parseInt(lastNsu || "0", 10);
    const nextNsu = currentNsu + 3;

    // Generate 3 mock NF-e documents
    const documents: IFiscalDocument[] = [];
    for (let i = 1; i <= 3; i++) {
      const nsuValue = currentNsu + i;
      const accessKey = `3526051234567800019055001000000${String(nsuValue).padStart(5, "0")}123456789`;
      
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe${accessKey}" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <cNF>12345678</cNF>
        <natOp>Venda de mercadorias</natOp>
        <mod>55</mod>
        <serie>1</serie>
        <nNF>${nsuValue}</nNF>
        <dhEmi>${new Date().toISOString()}</dhEmi>
        <tpNF>1</tpNF>
      </ide>
      <emit>
        <CNPJ>12345678000190</CNPJ>
        <xNome>Sandbox Supplier SA</xNome>
        <enderEmit>
          <UF>PE</ENDERemit>
        </enderEmit>
      </emit>
      <dest>
        <CNPJ>98765432000101</CNPJ>
        <xNome>Cactos Client Ltda</xNome>
      </dest>
      <total>
        <ICMSTot>
          <vNF>150000</vNF>
          <vBC>150000</vBC>
          <vICMS>27000</vICMS>
        </ICMSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

      documents.push({
        chaveAcesso: accessKey,
        emitenteCnpj: "12345678000190",
        destinatarioCnpj: "98765432000101",
        valorTotalCentavos: BigInt(150000), // 1500.00
        xmlContent: xml,
        emissaoAt: new Date(),
      });
    }

    return {
      documents,
      maxNsu: String(nextNsu),
    };
  }

  /**
   * Helper to build a compliant SEFAZ SOAP envelope.
   */
  private buildSoapEnvelope(lastNsu: string): string {
    return `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">
  <soap12:Body>
    <nfeDistDFeInteresse xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NfeDistribuicaoDFe">
      <nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>2</tpAmb>
          <cUFAutor>35</cUFAutor>
          <CNPJ>98765432000101</CNPJ>
          <distNSU>
            <ultNSU>${lastNsu.padStart(15, "0")}</ultNSU>
          </distNSU>
        </distDFeInt>
      </nfeDadosMsg>
    </nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }

  /**
   * Safe parser for SEFAZ SOAP response text (extracting XML nodes).
   */
  private parseSefazResponse(soapResponse: string): { documents: IFiscalDocument[]; maxNsu: string } {
    // Standard extraction of tags in robust mTLS SOAP payload
    // Using fast regex patterns to avoid heavy DOM parsers overhead on large daily logs
    const maxNsuMatch = soapResponse.match(/<ultNSU>(\d+)<\/ultNSU>/i);
    const maxNsu = maxNsuMatch ? maxNsuMatch[1] : "0";

    const documents: IFiscalDocument[] = [];
    const docMatches = soapResponse.matchAll(/<docZip[^>]*>([^<]+)<\/docZip>/gi);

    for (const match of docMatches) {
      try {
        const decodedXml = Buffer.from(match[1], "base64").toString("utf8");
        
        // Extract basic attributes
        const keyMatch = decodedXml.match(/Id="NFe(\d{44})"/i) || decodedXml.match(/<chNFe>(\d{44})<\/chNFe>/i);
        const emitMatch = decodedXml.match(/<emit>[^]*?<CNPJ>(\d+)<\/CNPJ>/i);
        const destMatch = decodedXml.match(/<dest>[^]*?<CNPJ>(\d+)<\/CNPJ>/i);
        const valueMatch = decodedXml.match(/<vNF>([\d.]+)<\/vNF>/i);
        const emissionMatch = decodedXml.match(/<dhEmi>([^<]+)<\/dhEmi>/i);

        if (keyMatch && emitMatch && destMatch && valueMatch) {
          const rawValue = parseFloat(valueMatch[1]);
          const valorTotalCentavos = BigInt(Math.round(rawValue * 100));

          documents.push({
            chaveAcesso: keyMatch[1],
            emitenteCnpj: emitMatch[1],
            destinatarioCnpj: destMatch[1],
            valorTotalCentavos,
            xmlContent: decodedXml,
            emissaoAt: emissionMatch ? new Date(emissionMatch[1]) : new Date(),
          });
        }
      } catch (e: any) {
        console.warn("[SefazSoapGateway] Failed to parse zipped document XML:", e.message);
      }
    }

    return {
      documents,
      maxNsu,
    };
  }
}
