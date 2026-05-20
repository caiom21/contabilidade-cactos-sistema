/**
 * @since v3.4 — pg-boss Queue Client
 * Singleton for background job queue backed by PostgreSQL.
 * Uses polling mode (not LISTEN/NOTIFY) for Supabase/PgBouncer compatibility.
 *
 * Producer: call getBoss() and use boss.send() to enqueue jobs.
 * Worker:   call getBoss() and use boss.work() to consume jobs.
 *
 * Why pg-boss (not BullMQ)?
 * - BullMQ requires Redis. This project uses only Supabase (PostgreSQL).
 * - Supabase uses PgBouncer which is incompatible with LISTEN/NOTIFY.
 * - pg-boss polling mode works reliably with PgBouncer connection pooler.
 */
import { PgBoss } from 'pg-boss';

// ── Job Type Definitions ──────────────────────────────────────────────────────

export interface FiscalDispatchJobData {
  documentId: string;
  clientId:   string;
  /**
   * Job priority.
   * HIGH = process immediately (after live SEFAZ capture)
   * NORMAL = batch re-audit or manual trigger
   */
  priority: 'HIGH' | 'NORMAL';
}

export interface ConferenceReportJobData {
  reportId: string;
  userId: string;
  xmlIds: string[];
  estadoDestino: string;
}

export interface SefazSyncJobData {
  portfolioId: string;
  clientId: string;
  pfxBase64Encrypted: string;
  passphraseEncrypted: string;
}

export const QUEUE_FISCAL_DISPATCH = 'fiscal-dispatch' as const;
export const QUEUE_CONFERENCE_REPORT = 'generate-conference-report' as const;
export const QUEUE_SEFAZ_SYNC = 'generate-sefaz-sync' as const;
export const QUEUE_DEMAND_ALERT = 'demand-alert-queue' as const;

// ── Singleton ─────────────────────────────────────────────────────────────────

declare global {
   
  var _pgBoss: PgBoss | undefined;
}

let bossStarted = false;

/**
 * Returns the singleton pg-boss instance.
 * Starts the boss on first call. Safe to call multiple times.
 *
 * Polling mode (newJobCheckInterval) is used instead of LISTEN/NOTIFY
 * to be compatible with Supabase PgBouncer connection pooler.
 */
export async function getBoss(): Promise<PgBoss> {
  if (!globalThis._pgBoss) {
    // Pass only valid ConstructorOptions fields.
    // monitorIntervalSeconds is in MaintenanceOptions (extends ConstructorOptions).
    // Use connectionString (DatabaseOptions field) for simplicity.
    globalThis._pgBoss = new PgBoss({
      connectionString: process.env.DATABASE_URL,
      // Polling mode: monitor checks for new jobs every 10 seconds
      // This avoids LISTEN/NOTIFY which is incompatible with PgBouncer
      monitorIntervalSeconds: 10,
    });
  }

  if (!bossStarted) {
    await globalThis._pgBoss.start();
    bossStarted = true;
    console.info('[pg-boss] Queue started — polling mode (PgBouncer-compatible)');
  }

  return globalThis._pgBoss;
}

/**
 * Enqueues a fiscal dispatch job for a captured document.
 * Safe to call from SefazCaptureService or any API route.
 *
 * Uses singletonKey to prevent duplicate jobs for the same document:
 * if a job for documentId is already pending, it won't be enqueued again.
 */
export async function enqueueFiscalDispatch(
  data: FiscalDispatchJobData
): Promise<string | null> {
  const boss = await getBoss();
  const jobId = await boss.send(QUEUE_FISCAL_DISPATCH, data, {
    priority: data.priority === 'HIGH' ? 1 : 0,
    // Prevent duplicate jobs for the same document
    singletonKey: data.documentId,
  });
  console.info(
    `[pg-boss] Enqueued fiscal-dispatch for document ${data.documentId} (jobId: ${jobId})`
  );
  return jobId;
}
