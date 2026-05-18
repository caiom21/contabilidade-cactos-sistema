/**
 * @since v4.1 — Conference Report Worker Route Handler
 * HTTP endpoint to trigger the ConferenceReport background worker.
 *
 * Designed to be called by:
 * - Netlify Scheduled Functions (cron-based drain)
 * - Internal hook/trigger for immediate background consumption
 *
 * Security: protected by WORKER_SECRET env var (x-worker-secret header).
 */

import { NextRequest, NextResponse } from "next/server";
import { getBoss, QUEUE_CONFERENCE_REPORT } from "@/lib/queue/boss";
import type { ConferenceReportJobData } from "@/lib/queue/boss";
import { ConferenceReportWorker } from "@/lib/reports/conference/ConferenceReportWorker";

export const runtime = "nodejs"; // TCP pg-boss required
export const maxDuration = 60; // 60s max lambda execution limit

const MAX_DRAIN_MS = 55_000;
const MAX_JOBS = 10;
const BATCH_SIZE = 1;

function isAuthorized(req: NextRequest): boolean {
  const secret = req.headers.get("x-worker-secret");
  return secret === process.env.WORKER_SECRET && !!process.env.WORKER_SECRET;
}

/**
 * POST /api/workers/conference-report
 * Drain and process pending conference report jobs.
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
    const worker = new ConferenceReportWorker();

    while (Date.now() - startTime < MAX_DRAIN_MS && processed < MAX_JOBS) {
      const jobs = await boss.fetch<ConferenceReportJobData>(QUEUE_CONFERENCE_REPORT, {
        batchSize: BATCH_SIZE,
      });

      if (!jobs || jobs.length === 0) break;

      for (const job of jobs) {
        try {
          await worker.handleJob(job);
          await boss.complete(QUEUE_CONFERENCE_REPORT, job.id);
          processed++;
          jobResults.push(`✓ ${job.data.reportId}`);
        } catch (err: any) {
          const message = err.message || String(err);
          await boss.fail(QUEUE_CONFERENCE_REPORT, job.id, { error: message });
          errors++;
          jobResults.push(`✗ ${job.data.reportId}: ${message}`);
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
    console.error("[ConferenceReportWorkerRoute] Fatal error:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

/**
 * GET /api/workers/conference-report
 * Health check endpoint for queue statistics.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const boss = await getBoss();
    const stats = await boss.getQueueStats(QUEUE_CONFERENCE_REPORT);

    return NextResponse.json({
      queue: QUEUE_CONFERENCE_REPORT,
      stats,
      status: "healthy",
    });
  } catch (err: any) {
    const message = err.message || String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
