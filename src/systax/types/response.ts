export interface SystaxResponse {
  resultado: {
    icms?: {
      aliquotaEfetiva?: number;
      baseCalculo?: number;
      valorCalculado?: number;
      st?: {
        baseCalculo?: number;
        valorCalculado?: number;
      };
      fundamentoLegal?: string;
    };
    pisCofins?: {
      aliquota?: number;
    };
  };
  erros?: Array<{ codigo: string; mensagem: string }>;
}
