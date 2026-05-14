/**
 * @since v3.4 — Fiscal Dispatch Worker Route Handler
 * HTTP endpoint to trigger the FiscalDispatch worker.
 *
 * Intended to be called by:
 * - Netlify Scheduled Functions (cron-based drain, e.g. every 2 minutes)
 * - Manual trigger during development
 * - Internal API call after bulk capture
 *
 * Security: protected by WORKER_SECRET env var (x-worker-secret header).
 * The worker drains jobs for up to MAX_DRAIN_MS milliseconds before returning.
 *
 * Requires Node.js runtime (pg-boss uses PostgreSQL directly — not compatible
 * with Edge Runtime which blocks TCP connections to databases).
 */
import { NextRequest, NextResponse } from 'next/server';
import { getBoss, QUEUE_FISCAL_DISPATCH } from '@/lib/queue/boss';
import type { FiscalDispatchJobData } from '@/lib/queue/boss';
import { dispatchFiscalCalculation } from '@/fiscal-dispatcher/fiscal-dispatch.worker';

export const runtime    = 'nodejs'; // pg-boss requires Node.js (TCP to PostgreSQL)
export const maxDuration = 60;       // Netlify/Vercel max function duration in seconds

/** Stay under Netlify's 60s function limit with safety margin */
const MAX_DRAIN_MS = 55_000;
/** Safety cap on jobs processed per invocation to control memory */
const MAX_JOBS     = 20;
/** Jobs fetched per batch from pg-boss */
const BATCH_SIZE   = 3;

function isAuthorized(req: NextRequest): boolean {
  const secret = req.headers.get('x-worker-secret');
  return secret === process.env.WORKER_SECRET && !!process.env.WORKER_SECRET;
}

/**
 * POST /api/workers/fiscal-dispatch
 * Drain the fiscal dispatch queue and process pending jobs.
 */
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

    // Drain queue until time limit or job cap is reached
    while (Date.now() - startTime < MAX_DRAIN_MS && processed < MAX_JOBS) {
      const jobs = await boss.fetch<FiscalDispatchJobData>(QUEUE_FISCAL_DISPATCH, { batchSize: BATCH_SIZE });
      if (!jobs || jobs.length === 0) break;

      for (const job of jobs) {
        try {
          await dispatchFiscalCalculation(job.data.documentId, job.data.clientId);
          await boss.complete(QUEUE_FISCAL_DISPATCH, job.id);
          processed++;
          jobResults.push(`✓ ${job.data.documentId}`);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          await boss.fail(QUEUE_FISCAL_DISPATCH, job.id, { error: message });
          errors++;
          jobResults.push(`✗ ${job.data.documentId}: ${message}`);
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
    console.error('[FiscalDispatchRoute] Fatal error:', err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

/**
 * GET /api/workers/fiscal-dispatch
 * Health check — returns current queue stats.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const boss  = await getBoss();
    const stats = await boss.getQueueStats(QUEUE_FISCAL_DISPATCH);

    return NextResponse.json({
      queue:  QUEUE_FISCAL_DISPATCH,
      stats,
      status: 'healthy',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
