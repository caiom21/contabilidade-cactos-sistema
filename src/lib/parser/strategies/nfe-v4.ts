import { toCents } from "@/lib/utils/money";
import { FiscalDocumentData, IFiscalParserStrategy } from "../types";

/**
 * Estratégia para NF-e v4.00 (Notas de Produto)
 */
export class NFeV4Strategy implements IFiscalParserStrategy {
  public canParse(xmlText: string): boolean {
    return xmlText.includes("<infNFe") || xmlText.includes("<nfeProc");
  }

  public parse(jsonObj: any): FiscalDocumentData {
    const nfeProc = jsonObj.nfeProc || jsonObj;
    const nfe = nfeProc.NFe || nfeProc;
    const infNFe = nfe.infNFe;
    const prot = nfeProc.protNFe?.infProt;

    if (!infNFe) {
      throw new Error("Estrutura NF-e inválida: tag <infNFe> não encontrada.");
    }

    const { ide, emit, dest, total, det } = infNFe;
    const detArray = Array.isArray(det) ? det : [det];
    const icmsTot = total?.ICMSTot;

    // Chave de Acesso: Prioriza o protocolo oficial
    const accessKey = prot?.chNFe?.toString() || infNFe["@_Id"]?.replace("NFe", "") || "";

    // Mapeamento de alíquota de referência (do primeiro item com ICMS)
    const firstDet = detArray[0];
    const firstIcms = firstDet?.imposto?.ICMS;
    const icmsType = firstIcms ? Object.keys(firstIcms).find(k => k.startsWith("ICMS")) : null;
    const aliqRef = (icmsType && firstIcms[icmsType]?.pICMS) ? parseFloat(firstIcms[icmsType].pICMS) : 0;

    return {
      accessKey,
      docNumber: ide.nNF?.toString() || "",
      dhEmi: ide.dhEmi || ide.dEmi || "",
      type: "NFe",
      modelo: ide.mod?.toString(),
      tpNF: ide.tpNF ? parseInt(ide.tpNF.toString()) : undefined,
      emitente: {
        cnpj: (emit.CNPJ || emit.CPF)?.toString() || "",
        name: emit.xNome || "",
        uf: emit.enderEmit?.UF || ""
      },
      destinatario: {
        cnpj: (dest.CNPJ || dest.CPF)?.toString() || "",
        name: dest.xNome || "",
        uf: dest.enderDest?.UF || ""
      },
      financials: {
        totalValue:  toCents(icmsTot?.vNF || "0"),
        vProd:       toCents(icmsTot?.vProd || "0"),
        vIcms:       toCents(icmsTot?.vICMS || "0"),
        vIcmsSt:     toCents(icmsTot?.vST || "0"),
        vIss:        0n,
        vIpi:        toCents(icmsTot?.vIPI || "0"),
        vOutro:      toCents(icmsTot?.vOutro || "0"),
        vSeg:        toCents(icmsTot?.vSeg || "0"),
        vFrete:      toCents(icmsTot?.vFrete || "0"),
        vDesc:       toCents(icmsTot?.vDesc || "0"),
        bcIcms:      toCents(icmsTot?.vBC || "0"),
        bcIcmsSt:    toCents(icmsTot?.vBCST || "0"),
        aliqIcmsRef: aliqRef
      },
      items: detArray.map((d: any) => {
        const itemIcms = d.imposto?.ICMS;
        const type = itemIcms ? Object.keys(itemIcms).find(k => k.startsWith("ICMS")) : null;
        const icmsData = type ? itemIcms[type] : {};

        return {
          description: d.prod?.xProd || "",
          quantity: parseFloat(d.prod?.qCom || "0"),
          unitPrice: toCents(d.prod?.vUnCom || "0"),
          vProd: toCents(d.prod?.vProd || "0"),
          cfop: d.prod?.CFOP?.toString(),
          ncm: d.prod?.NCM?.toString(),
          cest: d.prod?.CEST?.toString(),
          cst: icmsData.CST?.toString(),
          csosn: icmsData.CSOSN?.toString(),
          vBc: toCents(icmsData.vBC || "0"),
          vIcms: toCents(icmsData.vICMS || "0"),
          pIcms: icmsData.pICMS ? parseFloat(icmsData.pICMS) : 0
        };
      }),
      rawJson: jsonObj
    };
  }
}
