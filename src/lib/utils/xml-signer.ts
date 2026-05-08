import { SignedXml } from 'xml-crypto';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import forge from 'node-forge';

/**
 * @since v12.0 — XML Signer
 * Utilitário para assinatura digital de documentos XML utilizando Certificados A1.
 * Implementa o padrão Enveloped Signature (RSA-SHA256) exigido pelo ICP-Brasil.
 */
export class XmlSigner {
  /**
   * Assina uma string XML utilizando um certificado PFX.
   * 
   * @param xml String XML a ser assinada
   * @param pfx Buffer do arquivo .pfx / .p12
   * @param password Senha do certificado
   * @param tagToSign Nome da tag local que deve ser assinada (ex: 'infDPS', 'infNfse')
   * @returns String XML assinada
   */
  public static async sign(
    xml: string, 
    pfx: Buffer, 
    password: string, 
    tagToSign: string
  ): Promise<string> {
    // 1. Extração da Chave Privada e Certificado do PFX
    const p12Asn1 = forge.asn1.fromDer(pfx.toString('binary'));
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
    
    const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag });
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
    
    const keyBag = keyBags[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
    const certBag = certBags[forge.pki.oids.certBag]?.[0];
    
    if (!keyBag?.key || !certBag?.cert) {
        throw new Error('[XmlSigner] Chave ou Certificado não encontrados no PFX.');
    }

    const privateKeyPem = forge.pki.privateKeyToPem(keyBag.key);
    const certificateBase64 = Buffer.from(
        forge.asn1.toDer(forge.pki.certificateToAsn1(certBag.cert)).getBytes(),
        'binary'
    ).toString('base64');

    // 2. Configuração do SignedXml (xml-crypto)
    const sig = new SignedXml();
    
    // Adiciona referência à tag alvo com transformações C14N e Enveloped
    sig.addReference({
      xpath: `//*[local-name()='${tagToSign}']`,
      transforms: [
        "http://www.w3.org/2000/09/xmldsig#enveloped-signature", 
        "http://www.w3.org/TR/2001/REC-xml-c14n-20010315"
      ],
      digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256"
    });

    sig.privateKey = privateKeyPem;
    
    // Provedor de KeyInfo para incluir o certificado X509 no XML assinado
    sig.publicCert = Buffer.from(certificateBase64, 'base64');
    
    sig.signatureAlgorithm = "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";

    // 3. Execução da Assinatura
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const serialized = new XMLSerializer().serializeToString(doc);
    
    sig.computeSignature(serialized, {
      location: { reference: `//*[local-name()='${tagToSign}']`, action: 'after' }
    });
    
    return sig.getSignedXml();
  }
}
