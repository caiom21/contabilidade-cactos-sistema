import { toCents } from "@/lib/utils/money";
import { FiscalDocumentData, IFiscalParserStrategy } from "../types";

/**
 * Estratégia para NFS-e Padrão Nacional (Ambiente Dados Nacional - ADN)
 * Baseado no modelo DPS (Declaração de Prestação de Serviço)
 */
export class NfseNationalStrategy implements IFiscalParserStrategy {
  public canParse(xmlText: string, jsonObj: any): boolean {
    // Verifica se contém as tags típicas do padrão nacional / DPS
    return xmlText.includes("<infDPS") || xmlText.includes("<chNFSe") || !!jsonObj?.NFSe?.infNFSe;
  }

  public parse(jsonObj: any): FiscalDocumentData {
    const nfse = jsonObj.NFSe || jsonObj.infNFSe || jsonObj;
    const infNfse = nfse.infNFSe || nfse;
    
    const dps = infNfse.DPS?.infDPS || infNfse.infDPS;
    const prestador = dps?.prest || infNfse.prest;
    const tomador = dps?.tom || infNfse.tom;
    const servico = dps?.serv || infNfse.serv;
    const valores = servico?.vServ || servico;

    // Chave de Acesso Nacional (44 dígitos)
    const accessKey = (infNfse.chNFSe || "").toString().replace(/\D/g, "");

    return {
      accessKey,
      docNumber: infNfse.nNFSe?.toString() || "",
      dhEmi: infNfse.dhEmi || "",
      type: "NFSe",
      modelo: "39",
      tpNF: 1, // Saída
      emitente: {
        cnpj: (prestador?.CNPJ || prestador?.CPF)?.toString() || "",
        name: prestador?.xNome || "",
        uf: prestador?.end?.UF || ""
      },
      destinatario: {
        cnpj: (tomador?.CNPJ || tomador?.CPF)?.toString() || "",
        name: tomador?.xNome || "",
        uf: tomador?.end?.UF || ""
      },
      financials: {
        totalValue: toCents(servico?.vServ || "0"),
        vProd: toCents(servico?.vServ || "0"),
        vIcms: 0n,
        vIcmsSt: 0n,
        vIss: toCents(servico?.vISS || "0"),
        vIpi: 0n,
        vOutro: 0n,
        vSeg: 0n,
        vFrete: 0n,
        vDesc: toCents(servico?.vDesc || "0"),
        bcIcms: 0n,
        bcIcmsSt: 0n,
        aliqIcmsRef: servico?.aliq ? parseFloat(servico.aliq) : 0,
        
        // Retenções (Padrão Nacional)
        vIssRetido: toCents(servico?.vISSRet || "0"),
        vPisRetido: toCents(servico?.retFed?.vPIS || "0"),
        vCofinsRetido: toCents(servico?.retFed?.vCOFINS || "0"),
        vCsllRetido: toCents(servico?.retFed?.vCSLL || "0"),
        vIrRetido: toCents(servico?.retFed?.vIR || "0"),
        vInssRetido: toCents(servico?.retFed?.vINSS || "0"),
      },
      items: [{
        description: servico?.xDescServ || "Serviço Prestado (NFS-e Nacional)",
        quantity: 1,
        unitPrice: toCents(servico?.vServ || "0"),
        vProd: toCents(servico?.vServ || "0"),
        vBc: toCents(servico?.vBC || "0"),
        vIcms: 0n,
        pIcms: 0
      }],
      rawJson: jsonObj
    };
  }
}
