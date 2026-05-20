import { getBoss, SefazSyncJobData, QUEUE_SEFAZ_SYNC } from "@/lib/queue/boss";
import { prisma } from "@/lib/db";
import { PrismaCollectorRepository } from "@/infrastructure/collector/PrismaCollectorRepository";
import { SefazSoapGateway } from "@/infrastructure/collector/SefazSoapGateway";
import { CollectorSyncService } from "@/domain/collector/CollectorSyncService";

/**
 * Registers the background worker subscription to consume 'generate-sefaz-sync' jobs.
 */
export async function registerSefazCollectorWorker(): Promise<void> {
  const boss = await getBoss();

  await boss.work<SefazSyncJobData, any>(QUEUE_SEFAZ_SYNC, async (job: any) => {
    const jobData = Array.isArray(job) ? job[0] : job;
    if (!jobData) return;
    const { portfolioId, clientId, pfxBase64Encrypted, passphraseEncrypted } = jobData.data;
    console.info(`[SefazCollectorWorker] Commencing daily SEFAZ sync for client: ${clientId} in portfolio: ${portfolioId}`);

    const repository = new PrismaCollectorRepository(prisma);
    const gateway = new SefazSoapGateway();
    const service = new CollectorSyncService(repository, gateway);

    const result = await service.syncTenant({
      portfolioId,
      clientId,
      pfxBase64Encrypted,
      passphraseEncrypted,
      iv: "",
      authTag: "",
    });

    if (!result.success) {
      console.error(`[SefazCollectorWorker] Sync failed: ${result.errorMessage}`);
      throw new Error(`Sync failed: ${result.errorMessage}`);
    }

    console.info(`[SefazCollectorWorker] Sync successfully completed. Upserted ${result.documentsCount} documents. Last NSU: ${result.lastNsu}`);
    return {
      status: "COMPLETED",
      upsertedCount: result.documentsCount,
      lastNsu: result.lastNsu,
    };
  });

  console.info(`[SefazCollectorWorker] Successfully registered worker subscription for queue '${QUEUE_SEFAZ_SYNC}'`);
}
