export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";

// POST /api/portfolios/[id]/clients — Vincular Cliente
export const POST = withAuth("CREATE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem vincular clientes" }, { status: 403 });
    }

    const { id: portfolioId } = await ctx.params;
    const { clientId } = await req.json();

    if (!clientId) {
      return NextResponse.json({ error: "ID do cliente é obrigatório" }, { status: 400 });
    }

    const { prisma } = await import("@/lib/db");

    // Verificar se já existe vínculo
    const existing = await prisma.clientPortfolioAssignment.findUnique({
      where: { portfolioId_clientId: { portfolioId: portfolioId as string, clientId } }
    });

    if (existing) {
      return NextResponse.json({ error: "Cliente já vinculado a esta carteira" }, { status: 409 });
    }

    const assignment = await prisma.clientPortfolioAssignment.create({
      data: {
        portfolioId: portfolioId as string,
        clientId,
        assignedById: session.user.id
      },
      include: { client: { select: { id: true, nomeRazaoSocial: true } } }
    });

    await createAuditLog({
      userId: session.user.id,
      action: "ASSIGN",
      resource: "PORTFOLIO_CLIENT",
      details: { portfolioId, clientId, clientName: assignment.client.nomeRazaoSocial },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(assignment, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// DELETE /api/portfolios/[id]/clients — Remover vínculo
// Implementar DELETE no mesmo padrão se necessário v6.0
