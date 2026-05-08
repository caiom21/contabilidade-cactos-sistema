/**
 * Tipos Unificados para o Motor de Parsing v6.0
 */

type FiscalDocumentType = "NFe" | "NFSe" | "CTe";

interface FiscalEntity {
  cnpj: string;
  name: string;
  uf?: string;
  ie?: string; // Inscrição Estadual
  im?: string; // Inscrição Municipal
}

interface FiscalItem {
  description: string;
  quantity: number;
  unitPrice: bigint;
  vProd: bigint;
  cfop?: string;
  ncm?: string;
  cest?: string;
  cst?: string;
  csosn?: string;
  vBc?: bigint;
  vIcms?: bigint;
  pIcms?: number;
}

export interface FiscalDocumentData {
  accessKey: string;
  docNumber: string;
  dhEmi: string;
  type: FiscalDocumentType;
  tpNF?: number; // 0=Entrada, 1=Saída
  modelo?: string;
  
  emitente: FiscalEntity;
  destinatario: FiscalEntity;
  
  financials: {
    totalValue: bigint;
    vProd: bigint;
    vIcms: bigint;
    vIcmsSt: bigint;
    vIss: bigint;
    vIpi: bigint;
    vOutro: bigint;
    vSeg: bigint;
    vFrete: bigint;
    vDesc: bigint;
    bcIcms: bigint;
    bcIcmsSt: bigint;
    aliqIcmsRef?: number;
    // NFSe
    vIssRetido?: bigint;
    vPisRetido?: bigint;
    vCofinsRetido?: bigint;
    vCsllRetido?: bigint;
    vIrRetido?: bigint;
    vInssRetido?: bigint;
  };

  items: FiscalItem[];
  
  rawJson: any;
}

/**
 * Interface para Estratégias de Parsing
 */
export interface IFiscalParserStrategy {
  canParse(xmlText: string, jsonObj: any): boolean;
  parse(jsonObj: any): FiscalDocumentData;
}
