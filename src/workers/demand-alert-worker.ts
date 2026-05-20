import boss, { initPgBoss } from '../lib/pg-boss';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const QUEUE_NAME = 'demand-alert-queue';

async function startWorker() {
  await initPgBoss();

  await boss.work(QUEUE_NAME, async (job) => {
    const { alertId } = job.data as { alertId: string };
    console.log(`Processing alert: ${alertId}`);

    const alert = await prisma.demandAlert.findUnique({
      where: { id: alertId },
      include: { demand: true },
    });

    if (!alert || alert.status !== 'PENDING') {
      console.log(`Alert ${alertId} invalid or already processed.`);
      return;
    }

    // Lógica de notificação real (ex: Supabase Realtime ou Webhook)
    console.log(`Sending alert for demand: ${alert.demandId}`);

    // Marca como processado
    await prisma.demandAlert.update({
      where: { id: alertId },
      data: { status: 'PROCESSED' },
    });
  });

  console.log(`Worker listening on queue: ${QUEUE_NAME}`);
}

startWorker().catch(console.error);
