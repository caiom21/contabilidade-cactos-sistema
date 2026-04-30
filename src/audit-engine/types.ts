export interface EconetResult {
  ncm:               string;
  uf:                string;
  aliquotaInterna:   bigint;    // basis points (ex: 2050n = 20,5%)
  aliquotaInterest:  bigint;    // basis points
  mvaVigente?:       bigint;    // MVA em bps, se disponível
  beneficioFiscal?:  string;    // Descrição do benefício/redução vigente
  fundamentoLegal?:  string;    // Ex: "Decreto 54.008/2023 art. 3º"
  vigenciaInicio?:   Date;
  vigenciaFim?:      Date;
  scraped_at:        Date;
  scraper_version:   string;    // "8.0.0"
}

export type AuditStatus =
  | 'pending'
  | 'running'
  | 'ok'
  | 'divergent'
  | 'error'
  | 'scrape_failed';

export interface AuditResult {
  documentId:           string;
  status:               AuditStatus;
  icmsXml:              bigint;   // Valor destacado na NF
  icmsCalculado:        bigint;   // Valor pela Engine v7.0 + Econet
  divergenciaCentavos:  bigint;   // |icmsCalculado - icmsXml|
  needsContestation:    boolean;  // divergencia > R$ 100,00
  econetData?:          EconetResult;
  contestationDraftId?: string;   // UUID do rascunho gerado
  warnings:             string[];
  auditedAt:            Date;
}
