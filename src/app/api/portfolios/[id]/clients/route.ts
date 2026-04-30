export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { z } from "zod";

const AssignClientSchema = z.object({
  clientId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, { message: "ID de cliente inválido (UUID esperado)" }),
});

// POST /api/portfolios/[id]/clients — Vincular Cliente
export const POST = withAuth("CREATE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem vincular clientes" }, { status: 403 });
    }

    const { id: portfolioId } = await ctx.params;
    const body = await req.json();
    const validation = AssignClientSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({ error: "Dados inválidos", details: validation.error.format() }, { status: 400 });
    }
    const { clientId } = validation.data;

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

// DELETE /api/portfolios/[id]/clients?clientId=<uuid> — Remover vínculo
export const DELETE = withAuth("DELETE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem desvincular clientes" }, { status: 403 });
    }

    const { id: portfolioId } = (await ctx.params) as { id: string };
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json({ error: "Parâmetro clientId é obrigatório" }, { status: 400 });
    }

    // Validate UUIDs — SDD v6.0
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(portfolioId) || !uuidRegex.test(clientId)) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 400 });
    }

    const { prisma } = await import("@/lib/db");

    const assignment = await prisma.clientPortfolioAssignment.findUnique({
      where: { portfolioId_clientId: { portfolioId: portfolioId as string, clientId } },
      include: { client: { select: { nomeRazaoSocial: true } } },
    });

    if (!assignment) {
      return NextResponse.json({ error: "Vínculo não encontrado" }, { status: 404 });
    }

    await prisma.clientPortfolioAssignment.delete({
      where: { portfolioId_clientId: { portfolioId: portfolioId as string, clientId } },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "UNASSIGN",
      resource: "PORTFOLIO_CLIENT",
      details: {
        portfolioId,
        clientId,
        clientName: assignment.client.nomeRazaoSocial,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("[DELETE /portfolios/[id]/clients]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
