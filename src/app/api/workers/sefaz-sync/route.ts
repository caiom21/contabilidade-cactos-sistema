import { NextRequest, NextResponse } from "next/server";
import { getBoss, QUEUE_SEFAZ_SYNC } from "@/lib/queue/boss";
import type { SefazSyncJobData } from "@/lib/queue/boss";
import { prisma } from "@/lib/db";
import { PrismaCollectorRepository } from "@/infrastructure/collector/PrismaCollectorRepository";
import { SefazSoapGateway } from "@/infrastructure/collector/SefazSoapGateway";
import { CollectorSyncService } from "@/domain/collector/CollectorSyncService";

export const runtime = "nodejs"; // TCP pg-boss required
export const maxDuration = 60; // 60s max execution limit

const MAX_DRAIN_MS = 55_000;
const MAX_JOBS = 10;
const BATCH_SIZE = 1;

function isAuthorized(req: NextRequest): boolean {
  const secret = req.headers.get("x-worker-secret");
  return secret === process.env.WORKER_SECRET && !!process.env.WORKER_SECRET;
}

/**
 * POST /api/workers/sefaz-sync
 * Drain and process pending SEFAZ synchronization jobs.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();
  let processed = 0;
  let errors = 0;
  const jobResults: string[] = [];

  try {
    const boss = await getBoss();
    const repository = new PrismaCollectorRepository(prisma);
    const gateway = new SefazSoapGateway();
    const service = new CollectorSyncService(repository, gateway);

    while (Date.now() - startTime < MAX_DRAIN_MS && processed < MAX_JOBS) {
      const jobs = await boss.fetch<SefazSyncJobData>(QUEUE_SEFAZ_SYNC, {
        batchSize: BATCH_SIZE,
      });

      if (!jobs || jobs.length === 0) break;

      for (const job of jobs) {
        try {
          const { portfolioId, clientId, pfxBase64Encrypted, passphraseEncrypted } = job.data;

          await service.syncTenant({
            portfolioId,
            clientId,
            pfxBase64Encrypted,
            passphraseEncrypted,
            iv: "",
            authTag: "",
          });

          await boss.complete(QUEUE_SEFAZ_SYNC, job.id);
          processed++;
          jobResults.push(`✓ ${portfolioId} - ${clientId}`);
        } catch (err: any) {
          const message = err.message || String(err);
          await boss.fail(QUEUE_SEFAZ_SYNC, job.id, { error: message });
          errors++;
          jobResults.push(`✗ ${job.data.portfolioId} - ${job.data.clientId}: ${message}`);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      processed,
      errors,
      durationMs: Date.now() - startTime,
      jobs: jobResults,
    });
  } catch (err: any) {
    const message = err.message || String(err);
    console.error("[SefazSyncWorkerRoute] Fatal error:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

/**
 * GET /api/workers/sefaz-sync
 * Health check endpoint for queue statistics.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const boss = await getBoss();
    const stats = await boss.getQueueStats(QUEUE_SEFAZ_SYNC);

    return NextResponse.json({
      queue: QUEUE_SEFAZ_SYNC,
      stats,
      status: "healthy",
    });
  } catch (err: any) {
    const message = err.message || String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
