/**
 * Tipos Unificados para o Motor de Parsing v6.0
 */

export type FiscalDocumentType = "NFe" | "NFSe" | "CTe";

export interface FiscalEntity {
  cnpj: string;
  name: string;
  uf?: string;
  ie?: string; // Inscrição Estadual
  im?: string; // Inscrição Municipal
}

export interface FiscalItem {
  description: string;
  quantity: number;
  unitPrice: bigint;
  vProd: bigint;
  cfop?: string;
  ncm?: string;
  vBc?: bigint;
  vIcms?: bigint;
  pIcms?: number;
}

export interface FiscalDocumentData {
  accessKey: string;
  docNumber: string;
  dhEmi: string;
  type: FiscalDocumentType;
  
  emitente: FiscalEntity;
  destinatario: FiscalEntity;
  
  financials: {
    totalValue: bigint;
    vProd: bigint;
    vIcms: bigint;
    vIss: bigint;
    vIpi: bigint;
    bcIcms: bigint;
    aliqIcmsRef?: number;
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
