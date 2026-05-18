/**
 * @since v4.1 — Fiscal Conference Report & Legal Rules Engine Domain Types
 * English typed interfaces for NCM, segment, tax rules, and async job payloads.
 */

export interface ITaxGroupKey {
  ncm: string;
  segmento: string;
  aliquota: number;
}

export interface IAggregatedGroup {
  ncm: string;
  segmento: string;
  aliquota: number; // In Basis Points (e.g. 1800 = 18.00%)
  baseCalculo: bigint; // In centavos (BigInt)
  valorIcms: bigint; // In centavos (BigInt)
  quantidadeItens: number;
  legalBase?: string; // Resolved from PernambucoFiscalResolver
}

export interface IXmlTotalizerResult {
  xmlId: string;
  chaveAcesso: string;
  emitenteNome: string;
  emitenteCnpj: string;
  valorTotalNota: bigint; // In centavos (BigInt)
  agrupamentos: IAggregatedGroup[];
}

export interface IFiscalResolutionContext {
  ncm: string;
  cest?: string;
  cstCsosn: string;
}

export interface IFiscalRuleResult {
  calculationType: 'ST' | 'NORMAL' | 'ISENTO_REDUZIDO';
  mva: number; // In Basis Points (bps)
  aliquota: number; // In Basis Points (bps)
  legalBase: string;
}

export interface IConferenceReportJobData {
  reportId: string;
  userId: string;
  xmlIds: string[];
  estadoDestino: string;
}
