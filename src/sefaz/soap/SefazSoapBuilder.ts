import { UF_CODIGO } from '../constants/endpoints';

type TipoConsulta = 'por_nsu' | 'por_chave' | 'por_nsu_ultimo';

interface DistDFeParams {
  cnpj:      string;   // CNPJ do destinatário (sem formatação)
  uf:        string;   // UF do emitente do certificado
  nsuUltimo: string;   // último NSU processado (000000000000000 para busca inicial)
  ambiente:  1 | 2;    // 1=Produção, 2=Homologação
}

interface ConsChNFeParams {
  cnpj:    string;
  uf:      string;
  chave:   string;    // Chave de acesso de 44 dígitos
  ambiente: 1 | 2;
}

/**
 * Constrói os envelopes SOAP para o WebService NFeDistribuicaoDFe.
 * Baseado no leiaute MOC 7.0 — Visão Geral §5.
 */
export class SefazSoapBuilder {

  /**
   * Envelope para listagem de NF-es a partir do último NSU.
   * É o modo principal de operação periódica (cron job).
   */
  static buildDistDFe(params: DistDFeParams): string {
    const { cnpj, uf, nsuUltimo, ambiente } = params;
    const cUF    = UF_CODIGO[uf] ?? '26';
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');
    const nsuFmt  = nsuUltimo.padStart(15, '0');

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
  <soap12:Header/>
  <soap12:Body>
    <nfe:nfeDistDFeInteresse>
      <nfe:nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${ambiente}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpjFmt}</CNPJ>
          <distNSU>
            <ultNSU>${nsuFmt}</ultNSU>
          </distNSU>
        </distDFeInt>
      </nfe:nfeDadosMsg>
    </nfe:nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }

  /**
   * Envelope para download de um XML específico pela chave de acesso.
   * Usado após a listagem para obter o XML completo autorizado.
   */
  static buildConsChNFe(params: ConsChNFeParams): string {
    const { cnpj, uf, chave, ambiente } = params;
    const cUF     = UF_CODIGO[uf] ?? '26';
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');

    if (chave.replace(/\D/g, '').length !== 44) {
      throw new Error(`[SefazSoapBuilder] Chave de acesso inválida: "${chave}" (esperado 44 dígitos)`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
  <soap12:Header/>
  <soap12:Body>
    <nfe:nfeDistDFeInteresse>
      <nfe:nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${ambiente}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpjFmt}</CNPJ>
          <consChNFe>
            <chNFe>${chave.replace(/\D/g, '')}</chNFe>
          </consChNFe>
        </distDFeInt>
      </nfe:nfeDadosMsg>
    </nfe:nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }
}
