/**
 * @since v12.0 — NfseSoapBuilder
 * Constrói envelopes SOAP para o WebService de Distribuição da NFS-e Nacional (ADN).
 * Baseado no padrão nacional DPS/ABRASF simplificado.
 */
export class NfseSoapBuilder {

  /**
   * Envelope para distribuição de NFS-e (Notas Tomadas).
   */
  static buildDistDFe(params: {
    cnpj:      string;
    nsuUltimo: string;
    ambiente:  1 | 2;
  }): string {
    const { cnpj, nsuUltimo, ambiente } = params;
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');
    const nsuFmt  = nsuUltimo.padStart(15, '0');

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfse="http://www.nfse.gov.br/ws/distribuicao">
  <soap12:Header/>
  <soap12:Body>
    <nfse:nfseDistDFeInteresse>
      <nfse:nfseDadosMsg>
        <distDFeInt xmlns="http://www.nfse.gov.br/nfse" versao="1.00">
          <tpAmb>${ambiente}</tpAmb>
          <CNPJ>${cnpjFmt}</CNPJ>
          <distNSU>
            <ultNSU>${nsuFmt}</ultNSU>
          </distNSU>
        </distDFeInt>
      </nfse:nfseDadosMsg>
    </nfse:nfseDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }

  /**
   * Envelope para download de uma NFS-e específica por Chave de Acesso.
   */
  static buildConsChNFSe(params: {
    cnpj:    string;
    chave:   string;
    ambiente: 1 | 2;
  }): string {
    const { cnpj, chave, ambiente } = params;
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');
    const chaveFmt = chave.replace(/\D/g, '');

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfse="http://www.nfse.gov.br/ws/distribuicao">
  <soap12:Header/>
  <soap12:Body>
    <nfse:nfseDistDFeInteresse>
      <nfse:nfseDadosMsg>
        <distDFeInt xmlns="http://www.nfse.gov.br/nfse" versao="1.00">
          <tpAmb>${ambiente}</tpAmb>
          <CNPJ>${cnpjFmt}</CNPJ>
          <consChNFSe>
            <chNFSe>${chaveFmt}</chNFSe>
          </consChNFSe>
        </distDFeInt>
      </nfse:nfseDadosMsg>
    </nfse:nfseDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }
}
