import { toCents } from "@/lib/utils/money";
import { FiscalDocumentData, IFiscalParserStrategy } from "../types";

/**
 * Estratégia para NFS-e padrão ABRASF (Notas de Serviço)
 */
export class NFSeAbrasfStrategy implements IFiscalParserStrategy {
  public canParse(xmlText: string): boolean {
    return xmlText.includes("<ComplNfse") || xmlText.includes("<Nfse");
  }

  public parse(jsonObj: any): FiscalDocumentData {
    const nfse = jsonObj.Nfse || jsonObj.ComplNfse?.Nfse || jsonObj;
    const infNfse = nfse.InfNfse || nfse;
    
    const dps = infNfse.DeclaracaoPrestacaoServico?.InfDeclaracaoPrestacaoServico;
    const prestador = dps?.Prestador || infNfse.PrestadorServico;
    const tomador = dps?.TomadorServico || infNfse.TomadorServico;
    const servico = dps?.Servico || infNfse.Servico;
    const valores = servico?.Valores;

    // Chave de Acesso: Código de Verificação ou Número da Nota
    const accessKey = (infNfse.CodigoVerificacao || infNfse.Numero)?.toString() || "";

    return {
      accessKey,
      docNumber: infNfse.Numero?.toString() || "",
      dhEmi: infNfse.DataEmissao || "",
      type: "NFSe",
      tpNF: 1, // NFSe emitted is Output
      emitente: {
        cnpj: (prestador?.Cnpj || prestador?.IdentificacaoPrestador?.Cnpj)?.toString() || "",
        name: prestador?.RazaoSocial || "",
        uf: "" 
      },
      destinatario: {
        cnpj: (tomador?.Cnpj || tomador?.IdentificacaoTomador?.Cnpj)?.toString() || "",
        name: tomador?.RazaoSocial || "",
        uf: ""
      },
      financials: {
        totalValue: toCents(valores?.ValorServicos || "0"),
        vProd: toCents(valores?.ValorServicos || "0"),
        vIcms: 0n,
        vIcmsSt: 0n,
        vIss: toCents(valores?.ValorIss || "0"),
        vIpi: 0n,
        vOutro: 0n,
        vSeg: 0n,
        vFrete: 0n,
        vDesc: 0n,
        bcIcms: 0n,
        bcIcmsSt: 0n,
        aliqIcmsRef: valores?.Aliquota ? parseFloat(valores.Aliquota) : 0,
        // Retentions
        vIssRetido: toCents(valores?.ValorIssRetido || "0"),
        vPisRetido: toCents(valores?.ValorPis || "0"),
        vCofinsRetido: toCents(valores?.ValorCofins || "0"),
        vCsllRetido: toCents(valores?.ValorCsll || "0"),
        vIrRetido: toCents(valores?.ValorIr || "0"),
        vInssRetido: toCents(valores?.ValorInss || "0"),
      },
      items: [{
        description: servico?.Discriminacao || "Serviço Prestado (NFSe)",
        quantity: 1,
        unitPrice: toCents(valores?.ValorServicos || "0"),
        vProd: toCents(valores?.ValorServicos || "0"),
        vBc: 0n,
        vIcms: 0n,
        pIcms: 0
      }],
      rawJson: jsonObj
    };
  }
}
