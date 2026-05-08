import { prisma as db } from '@/lib/db';

export class NsuTrackerService {

  /**
   * Retorna o último NSU processado para o cliente e tipo específico.
   */
  async getLastNsu(clientId: string, type: 'NFE' | 'NFSE' = 'NFE'): Promise<string> {
    const field = type === 'NFE' ? 'nsuLast' : 'nsuLastNfse';
    const config = await db.clientConfiguration.findUnique({
      where:  { clientId },
      select: { [field]: true },
    });
    const val = config?.[field] as string | undefined;
    return val?.padStart(15, '0') ?? '000000000000000';
  }

  /**
   * Persiste o NSU mais recente após processamento bem-sucedido de uma página.
   */
  async updateLastNsu(clientId: string, nsu: string, type: 'NFE' | 'NFSE' = 'NFE'): Promise<void> {
    const field = type === 'NFE' ? 'nsuLast' : 'nsuLastNfse';
    await db.clientConfiguration.update({
      where: { clientId },
      data: {
        [field]:       nsu.padStart(15, '0'),
        lastCaptureAt: new Date(),
      },
    });
  }

  /**
   * Reseta o NSU para zero.
   */
  async resetNsu(clientId: string, type: 'NFE' | 'NFSE' = 'NFE'): Promise<void> {
    const field = type === 'NFE' ? 'nsuLast' : 'nsuLastNfse';
    await db.clientConfiguration.update({
      where: { clientId },
      data:  { [field]: '000000000000000' },
    });
  }
}
