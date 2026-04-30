export const ECONET_SELECTORS = {
  version:          '2024-v1',
  ncmInput:         '#input_ncm',
  ufSelect:         '#select_uf',
  btnConsultar:     '#btn_consultar',
  resultContainer:  '.resultado-consulta',
  aliquotaInterna:  '.aliquota-interna',
  aliquotaInterest: '.aliquota-interestadual',
  mvaVigente:       '.mva-vigente',
  beneficioFiscal:  '.beneficio-fiscal',
  fundamentoLegal:  '.fundamento-legal',
} as const;

/** Fallbacks por campo: mais específico → mais genérico */
export const SELECTOR_FALLBACKS: Record<string, string[]> = {
  aliquotaInterna: [
    '.aliquota-interna',
    '[data-field="aliquota_interna"]',
    'td:nth-child(3)',   // posição na tabela como último recurso
  ],
  aliquotaInterest: [
    '.aliquota-interestadual',
    '[data-field="aliquota_interestadual"]',
  ],
};
