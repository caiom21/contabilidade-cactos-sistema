export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";

/**
 * Fallback for pg_cron: Endpoint protegido por CRON_SECRET
 * Para ser chamado via Vercel Cron Jobs ou similar.
 *
 * vercel.json:
 * { "crons": [{ "path": "/api/cron/refresh-views", "schedule": "0 *\/6 * * *" }] }
 */
export async function GET(req: Request) {
  try {
    // Verificar secret
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { prisma } = await import("@/lib/db");

    // Refresh materialized views
    const results: string[] = [];

    try {
      await prisma.$executeRawUnsafe("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_client_compliance");
      results.push("mv_client_compliance refreshed");
    } catch (e) {
      results.push(`mv_client_compliance failed: ${(e as Error).message}`);
    }

    try {
      await prisma.$executeRawUnsafe("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_overdue_summary");
      results.push("mv_overdue_summary refreshed");
    } catch (e) {
      results.push(`mv_overdue_summary failed: ${(e as Error).message}`);
    }

    // Auto-archive
    try {
      await prisma.$executeRawUnsafe("SELECT auto_archive_documents()");
      results.push("auto_archive_documents executed");
    } catch (e) {
      results.push(`auto_archive_documents failed: ${(e as Error).message}`);
    }

    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      results,
    });
  } catch (error) {
    console.error("Cron refresh error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
