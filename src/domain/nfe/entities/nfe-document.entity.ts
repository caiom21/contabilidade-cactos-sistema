export interface NFeDocument {
  accessKey: string;
  xml: string;
  schema: string;
  type: 'procNFe' | 'resNFe' | 'procEventoNFe' | 'resEvento';
}

export interface NFeDistributionResult {
  cStat: string;
  xMotivo: string;
  ultNSU: string;
  maxNSU: string;
  documents: NFeDocument[];
}

export interface NFeDistributionParams {
  cnpj: string;
  uf: string;
  lastNsu: string;
  ambiente: 1 | 2;
}
