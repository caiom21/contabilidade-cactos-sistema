/**
 * Parser for plain text/OCR extractions of NFSe notes.
 * Extracts key fields for ingestion and auditing.
 */
export interface ExtractedNFSeTextData {
  accessKey: string;
  docNumber: string;
  dhEmi: string;
  type: "NFSe";
  emitente: {
    cnpj: string;
    name: string;
  };
  destinatario: {
    cnpj: string;
    name: string;
  };
  financials: {
    totalValue: bigint;
    vProd: bigint;
    vIcms: bigint;
    vIss: bigint;
    vIpi: bigint;
    bcIcms: bigint;
  };
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: bigint;
    vProd: bigint;
  }>;
}

export function parseNFSeText(text: string): ExtractedNFSeTextData | null {
  // Normalize whitespace
  const cleanText = text.replace(/\s+/g, ' ');

  const accessKeyMatch = cleanText.match(/ChavedeAcessodaNFS-e\s+(\d{44})/);
  const docNumberMatch = cleanText.match(/NúmerodaNFS-e\s+(\d+)/);
  const emissaoMatch   = cleanText.match(/CompetênciadaNFS-e\s+(\d{2}\/\d{2}\/\d{4})/);
  
  const emitenteCnpjMatch = cleanText.match(/EMITENTEDANFS-e.*?CNPJ\/CPF\/NIF\s+([\d./-]+)/);
  const emitenteNameMatch = cleanText.match(/EMITENTEDANFS-e.*?Nome\/NomeEmpresarial\s+(.+?)(?=\s+(E-mail|Endereço|Inscrição|Telefone|TOMADOR|SERVIÇO))/);

  const tomadorCnpjMatch = cleanText.match(/TOMADORDOSERVIÇO.*?CNPJ\/CPF\/NIF\s+([\d./-]+)/);
  const tomadorNameMatch = cleanText.match(/TOMADORDOSERVIÇO.*?Nome\/NomeEmpresarial\s+(.+?)(?=\s+(E-mail|Endereço|Inscrição|Telefone|INTERMEDIÁRIO|SERVIÇO))/);

  const valorServicoMatch = cleanText.match(/ValordoServiço\s+R\$\s*([\d.,]+)/);
  const issqnMatch        = cleanText.match(/ISSQNApurado\s+R\$\s*([\d.,]+)/);

  if (!accessKeyMatch || !emitenteCnpjMatch) {
    return null; // Not this format
  }

  const accessKey = accessKeyMatch[1];
  const docNumber = docNumberMatch ? docNumberMatch[1] : "";
  
  let dhEmi = new Date().toISOString();
  if (emissaoMatch) {
    const [d, m, y] = emissaoMatch[1].split('/');
    dhEmi = `${y}-${m}-${d}T12:00:00.000Z`;
  }

  const parseCurrency = (val: string) => {
    if (!val) return 0n;
    const clean = val.replace(/\./g, '').replace(',', '.');
    return BigInt(Math.round(parseFloat(clean) * 100));
  };

  const valorTotal = valorServicoMatch ? parseCurrency(valorServicoMatch[1]) : 0n;
  const vIss       = issqnMatch ? parseCurrency(issqnMatch[1]) : 0n;

  return {
    accessKey,
    docNumber,
    dhEmi,
    type: "NFSe",
    emitente: {
      cnpj: emitenteCnpjMatch[1].replace(/\D/g, ''),
      name: emitenteNameMatch ? emitenteNameMatch[1].trim() : "Emitente Desconhecido",
    },
    destinatario: {
      cnpj: tomadorCnpjMatch ? tomadorCnpjMatch[1].replace(/\D/g, '') : "",
      name: tomadorNameMatch ? tomadorNameMatch[1].trim() : "Tomador Desconhecido",
    },
    financials: {
      totalValue: valorTotal,
      vProd: valorTotal,
      vIcms: 0n,
      vIss: vIss,
      vIpi: 0n,
      bcIcms: valorTotal,
    },
    items: [
      {
        description: "Serviços Prestados",
        quantity: 1,
        unitPrice: valorTotal,
        vProd: valorTotal,
      }
    ]
  };
}
