export interface SystaxPayload {
  documentId?: string;
  ncm: string;
  ufOrigem: string;
  ufDestino: string;
  cliente: {
    cnpj: string;
    cnae?: string;
    contribuinteIpi: boolean;
    regimePisCofins?: string;
  };
  fornecedor: {
    cnpj: string;
    uf: string;
  };
  valorOperacao: number;
  quantidade: number;
}
