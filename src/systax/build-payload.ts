import { SystaxPayload } from './types/payload';
import { getSystaxRegimeId } from './constants/regime-ids';

export function buildSystaxPayload(data: {
  documentId?: string;
  ncm: string;
  ufOrigem: string;
  ufDestino: string;
  valorOperacao: number;
  quantidade?: number;
  client: any; // Prisma Client object
  supplier?: any; // Prisma Supplier object
}): SystaxPayload {
  return {
    documentId: data.documentId,
    ncm: data.ncm,
    ufOrigem: data.ufOrigem,
    ufDestino: data.ufDestino,
    valorOperacao: data.valorOperacao,
    quantidade: data.quantidade || 1,
    cliente: {
      cnpj: data.client.cnpj,
      cnae: data.client.cnae || undefined,
      contribuinteIpi: data.client.contribuinteIpi || false,
      regimePisCofins: String(getSystaxRegimeId(data.client.regimePisCofins)),
    },
    fornecedor: {
      cnpj: data.supplier?.cnpj || '00000000000000',
      uf: data.supplier?.uf || data.ufOrigem,
    },
  };
}
