/**
 * @since v3.4 — Demand Alert Worker Route Handler
 * HTTP endpoint to trigger the DemandAlert worker.
 *
 * Intended to be called by Netlify Scheduled Functions or internal API calls.
 * Security: protected by WORKER_SECRET env var (x-worker-secret header).
 */
import { NextRequest, NextResponse } from 'next/server';
import { getBoss, QUEUE_DEMAND_ALERT } from '@/lib/queue/boss';
import { prisma } from '@/lib/db';

export const runtime    = 'nodejs';
export const maxDuration = 60;

const MAX_DRAIN_MS = 55_000;
const MAX_JOBS     = 20;
const BATCH_SIZE   = 3;

function isAuthorized(req: NextRequest): boolean {
  const secret = req.headers.get('x-worker-secret');
  return secret === process.env.WORKER_SECRET && !!process.env.WORKER_SECRET;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startTime = Date.now();
  let processed   = 0;
  let errors      = 0;
  const jobResults: string[] = [];

  try {
    const boss = await getBoss();

    while (Date.now() - startTime < MAX_DRAIN_MS && processed < MAX_JOBS) {
      const jobs = await boss.fetch<{ alertId: string }>(QUEUE_DEMAND_ALERT, { batchSize: BATCH_SIZE });
      if (!jobs || jobs.length === 0) break;

      for (const job of jobs) {
        try {
          const { alertId } = job.data;
          
          const alert = await prisma.demandAlert.findUnique({
            where: { id: alertId },
            include: { demand: true },
          });

          if (alert && alert.status === 'PENDING') {
            console.log(`Sending alert for demand: ${alert.demandId}`);
            await prisma.demandAlert.update({
              where: { id: alertId },
              data: { status: 'PROCESSED' },
            });
          }

          await boss.complete(QUEUE_DEMAND_ALERT, job.id);
          processed++;
          jobResults.push(`✓ ${alertId}`);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          await boss.fail(QUEUE_DEMAND_ALERT, job.id, { error: message });
          errors++;
          jobResults.push(`✗ ${job.data.alertId}: ${message}`);
        }
      }
    }

    return NextResponse.json({
      ok:         true,
      processed,
      errors,
      durationMs: Date.now() - startTime,
      jobs:       jobResults,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[DemandAlertRoute] Fatal error:', err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
