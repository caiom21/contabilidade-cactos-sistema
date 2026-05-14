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

interface ManifestationParams {
  cnpj: string;
  chave: string;
  tpEvento: '210200' | '210210' | '210220' | '210240';
  ambiente: 1 | 2;
  sequenceNumber?: number;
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

  /**
   * Envelope para Manifestação do Destinatário.
   * Endpoint: NFeRecepcaoEvento (Ambiente Nacional 91)
   */
  static buildManifestation(params: ManifestationParams): string {
    const { cnpj, chave, tpEvento, ambiente, sequenceNumber = 1 } = params;
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');
    const chaveFmt = chave.replace(/\D/g, '');
    const dhEvento = new Date().toISOString().replace(/\.\d+Z$/, '-03:00'); // Fuso Brasil
    
    const descEvento: Record<string, string> = {
      '210200': 'Confirmacao da Operacao',
      '210210': 'Ciencia da Operacao',
      '210220': 'Desconhecimento da Operacao',
      '210240': 'Operacao nao Realizada',
    };

    const eventId = `ID${tpEvento}${chaveFmt}${String(sequenceNumber).padStart(2, '0')}`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4">
  <soap12:Header/>
  <soap12:Body>
    <nfe:nfeDadosMsg>
      <envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
        <idLote>1</idLote>
        <evento versao="1.00">
          <infEvento Id="${eventId}">
            <cOrgao>91</cOrgao>
            <tpAmb>${ambiente}</tpAmb>
            <CNPJ>${cnpjFmt}</CNPJ>
            <chNFe>${chaveFmt}</chNFe>
            <dhEvento>${dhEvento}</dhEvento>
            <tpEvento>${tpEvento}</tpEvento>
            <nSeqEvento>${sequenceNumber}</nSeqEvento>
            <verEvento>1.00</verEvento>
            <detEvento versao="1.00">
              <descEvento>${descEvento[tpEvento]}</descEvento>
            </detEvento>
          </infEvento>
        </evento>
      </envEvento>
    </nfe:nfeDadosMsg>
  </soap12:Body>
</soap12:Envelope>`;
  }
}
