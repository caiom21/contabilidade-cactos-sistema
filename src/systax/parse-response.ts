import { SystaxResponse } from './types/response';

export interface ParsedTaxResult {
  icmsCalculadoCentavos: bigint;
  stCalculadoCentavos: bigint;
  fundamentoLegal: string;
  erros: string[];
}

export function parseSystaxResponse(response: SystaxResponse): ParsedTaxResult {
  if (response.erros && response.erros.length > 0) {
    return {
      icmsCalculadoCentavos: 0n,
      stCalculadoCentavos: 0n,
      fundamentoLegal: '',
      erros: response.erros.map((e) => e.mensagem),
    };
  }

  const icms = response.resultado?.icms;
  
  const icmsCalc = icms?.valorCalculado ? BigInt(Math.round(icms.valorCalculado * 100)) : 0n;
  const stCalc = icms?.st?.valorCalculado ? BigInt(Math.round(icms.st.valorCalculado * 100)) : 0n;
  const fundamentoLegal = icms?.fundamentoLegal || 'Fundamento não fornecido pela TaaS.';

  return {
    icmsCalculadoCentavos: icmsCalc,
    stCalculadoCentavos: stCalc,
    fundamentoLegal,
    erros: [],
  };
}
