import { prisma as db } from '@/lib/db';

export class NsuTrackerService {

  /**
   * Retorna o último NSU processado para o cliente.
   * Retorna "000000000000000" (15 zeros) se nunca consultado — busca histórica completa.
   */
  async getLastNsu(clientId: string): Promise<string> {
    const config = await db.clientConfiguration.findUnique({
      where:  { clientId },
      select: { nsuLast: true },
    });
    return config?.nsuLast?.padStart(15, '0') ?? '000000000000000';
  }

  /**
   * Persiste o NSU mais recente após processamento bem-sucedido de uma página.
   * Chamado a cada "página" de resultados — não apenas ao final — para
   * garantir retomada segura em caso de falha no meio do lote.
   */
  async updateLastNsu(clientId: string, nsu: string): Promise<void> {
    await db.clientConfiguration.update({
      where: { clientId },
      data: {
        nsuLast:       nsu.padStart(15, '0'),
        lastCaptureAt: new Date(),
      },
    });
  }

  /**
   * Reseta o NSU para zero — reprocessa todo o histórico.
   * Usar apenas em casos de reprocessamento explícito pelo admin.
   */
  async resetNsu(clientId: string): Promise<void> {
    await db.clientConfiguration.update({
      where: { clientId },
      data:  { nsuLast: '000000000000000' },
    });
  }
}
