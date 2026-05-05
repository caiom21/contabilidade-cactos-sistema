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
      emitente: {
        cnpj: (prestador?.Cnpj || prestador?.IdentificacaoPrestador?.Cnpj)?.toString() || "",
        name: prestador?.RazaoSocial || "",
        uf: "" // NFSe ABRASF nem sempre traz UF na tag básica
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
        bcIcms: 0n,
        aliqIcmsRef: 0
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
