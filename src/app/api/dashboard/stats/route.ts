export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";

// GET /api/dashboard/stats
// v5.0 — Consome materialized views para respostas ultra-rápidas
export const GET = withAuth("READ", "DASHBOARD", async (req, _ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");

    // v5.0 — Filtrar por clientes acessíveis
    const accessibleClientIds = await getAccessibleClientIds(session.user.id);

    if (accessibleClientIds.length === 0) {
      return NextResponse.json({
        totalDocuments: 0,
        totalClients: 0,
        expiringCount: 0,
        inDayPercentage: 100,
        documentsByCategory: [],
        expiringDocuments: [],
        compliance: [],
        overdueSummary: [],
      });
    }

    const clientFilter = accessibleClientIds.map((id) => `'${id}'`).join(",");

    // Tentar usar materialized views primeiro
    let compliance: unknown[] = [];
    let overdueSummary: unknown[] = [];
    let usedMaterializedViews = false;

    try {
      compliance = await prisma.$queryRawUnsafe(
        `SELECT * FROM mv_client_compliance WHERE client_id IN (${clientFilter}) ORDER BY compliance_pct ASC LIMIT 20`
      );
      overdueSummary = await prisma.$queryRawUnsafe(
        `SELECT * FROM mv_overdue_summary WHERE client_id IN (${clientFilter}) ORDER BY days_overdue DESC LIMIT 10`
      );
      usedMaterializedViews = true;
    } catch {
      // Materialized views não existem ainda — fallback para queries diretas
    }

    // Queries diretas (fallback ou complementares)
    const now = new Date();
    const in7Days = new Date(now);
    in7Days.setDate(in7Days.getDate() + 7);

    const [
      totalDocuments,
      totalClients,
      expiringCount,
      expiredCount,
      documentsByCategory,
      expiringDocuments,
    ] = await Promise.all([
      prisma.document.count({
        where: { clientId: { in: accessibleClientIds }, archived: false },
      }),
      prisma.client.count({
        where: { id: { in: accessibleClientIds }, isActive: true },
      }),
      prisma.document.count({
        where: {
          clientId: { in: accessibleClientIds },
          dueDate: { gte: now, lte: in7Days },
          status: { not: "CONCLUIDO" },
          archived: false,
        },
      }),
      prisma.document.count({
        where: {
          clientId: { in: accessibleClientIds },
          dueDate: { lt: now },
          status: { not: "CONCLUIDO" },
          archived: false,
        },
      }),
      prisma.document.groupBy({
        by: ["categoryId"],
        where: { clientId: { in: accessibleClientIds }, archived: false },
        _count: { _all: true },
      }),
      prisma.document.findMany({
        where: {
          clientId: { in: accessibleClientIds },
          dueDate: { lte: in7Days },
          status: { not: "CONCLUIDO" },
          archived: false,
        },
        include: {
          client: { select: { id: true, nomeRazaoSocial: true } },
          category: { select: { id: true, code: true, name: true } },
        },
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
    ]);

    const inDayPercentage =
      totalDocuments > 0
        ? Math.round(((totalDocuments - expiredCount) / totalDocuments) * 100)
        : 100;

    return NextResponse.json({
      totalDocuments,
      totalClients,
      expiringCount,
      inDayPercentage,
      documentsByCategory,
      expiringDocuments,
      compliance: usedMaterializedViews ? compliance : [],
      overdueSummary: usedMaterializedViews ? overdueSummary : [],
      _meta: { usedMaterializedViews },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
