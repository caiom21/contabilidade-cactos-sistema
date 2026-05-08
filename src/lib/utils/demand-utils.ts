import { DemandStatus } from "@prisma/client";

export function getStatusColor(status: DemandStatus): string {
  switch (status) {
    case 'NOVA': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
    case 'EM_ANDAMENTO': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    case 'AGUARDANDO': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'FINALIZADA': return 'bg-green-500/10 text-green-500 border-green-500/20';
    case 'ATRASADA': return 'bg-red-500/10 text-red-500 border-red-500/20';
    case 'CANCELADA': return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    default: return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
  }
}

export function formatDemandCode(code?: number, pad = 6): string {
  if (!code || code <= 0) return '-';
  return `#${String(code).padStart(pad, '0')}`;
}

export function getStatusLabel(status: DemandStatus): string {
  switch (status) {
    case 'NOVA': return 'Nova';
    case 'EM_ANDAMENTO': return 'Em Andamento';
    case 'AGUARDANDO': return 'Aguardando';
    case 'FINALIZADA': return 'Finalizada';
    case 'ATRASADA': return 'Atrasada';
    case 'CANCELADA': return 'Cancelada';
    default: return status;
  }
}
