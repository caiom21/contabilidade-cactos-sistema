/**
 * @since v4.1 — Conference Report Status Handler (GET)
 * Returns status, totalized metrics, download URL, and errors for a specific report.
 *
 * Security: protected by withAuth('READ', 'REPORTS') RBAC + strict owner user checks.
 * Language: English.
 */

import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export const GET = withAuth<{ reportId: string }>("READ", "REPORTS", async (req, ctx, session) => {
  try {
    const { reportId } = await ctx.params;

    if (!reportId) {
      return NextResponse.json({ error: "O ID do relatório é obrigatório." }, { status: 400 });
    }

    // Load report from database
    const report = await prisma.relatorioConferencia.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      return NextResponse.json({ error: "Relatório de conferência fiscal não encontrado." }, { status: 404 });
    }

    // Multitenant & Resource Ownership Protection: users can only fetch their own reports
    // Admin/Master can only fetch reports within their own tenant
    const isOwner = report.userId === session.user.id;
    const isTenantAdmin = (session.user.role === "ADMIN" || session.user.role === "MASTER") 
                          && (report as any).tenantId === session.user.tenantId;

    if (!isOwner && !isTenantAdmin) {
      console.warn(`[API] 403 Forbidden: User ${session.user.email} (Tenant: ${session.user.tenantId}) tried to access report ${reportId} belonging to user ${report.userId} (Tenant: ${(report as any).tenantId})`);
      return NextResponse.json(
        { error: "Acesso negado. Este recurso pertence a outro tenant." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      id: report.id,
      status: report.status,
      totalXmls: report.totalXmls,
      pdfUrl: report.pdfUrl,
      errorMessage: report.errorMessage,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
    });

  } catch (error: any) {
    console.error(`[API] Error fetching report status:`, error);
    return NextResponse.json(
      { error: "Erro interno ao resgatar o status do relatório.", details: error.message },
      { status: 500 }
    );
  }
});
