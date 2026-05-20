import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { PrismaCollectorRepository } from "@/infrastructure/collector/PrismaCollectorRepository";
import { getBoss, QUEUE_SEFAZ_SYNC } from "@/lib/queue/boss";

export const runtime = "nodejs";

function isAuthorized(req: Request): boolean {
  // Access headers using standard Request headers API to support standard server environments
  const secret = req.headers.get("x-cron-secret");
  return secret === process.env.CRON_SECRET && !!process.env.CRON_SECRET;
}

/**
 * POST /api/cron/collector-trigger
 * Daily trigger to iterate over all active tenants and enqueue their capture jobs.
 */
export async function POST(req: Request): Promise<Response> {
  if (!isAuthorized(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const repository = new PrismaCollectorRepository(prisma);
    const boss = await getBoss();

    // Fetch active portfolios' certificates
    const certificates = await repository.fetchActiveTenantsCertificates();
    console.info(`[CollectorCronTrigger] Discovered ${certificates.length} active digital certificates for sync.`);

    let scheduledCount = 0;

    for (const cert of certificates) {
      // Schedule individual, isolated job in the pg-boss queue
      await boss.send(
        QUEUE_SEFAZ_SYNC,
        {
          portfolioId: cert.portfolioId,
          clientId: cert.clientId,
          pfxBase64Encrypted: cert.pfxBase64Encrypted,
          passphraseEncrypted: cert.passphraseEncrypted,
        },
        {
          singletonKey: `${cert.portfolioId}_${cert.clientId}`, // Avoid duplicates in the queue
          retryLimit: 3,
          retryDelay: 300, // 5 minutes backoff
        }
      );
      scheduledCount++;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: `Successfully scheduled ${scheduledCount} tenant capture tasks.`,
        scheduledCount,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    const message = err.message || String(err);
    console.error("[CollectorCronTrigger] Fatal execution failure:", err);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
