/**
 * @since v12.0 — ADN Constants
 * Status codes and endpoints for the National Service Invoice Environment (ADN).
 */

export const ADN_STATUS = {
  DOCUMENTOS_ENCONTRADOS: '138',
  SEM_DOCUMENTOS: '137',
  LOTE_PROCESSADO: '128',
  CONSUMO_INDEVIDO: '656',
  ERRO_CHAVE_ACESSO: '225',
};

export const ADN_ENDPOINTS = {
  PRODUCAO: 'https://adn.nfse.gov.br/contribuintes/DFe',
  HOMOLOGACAO: 'https://hom.adn.nfse.gov.br/contribuintes/DFe',
};
