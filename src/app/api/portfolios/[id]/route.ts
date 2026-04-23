export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";

// GET /api/portfolios/[id]
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    const { prisma } = await import("@/lib/db");

    const portfolio = await prisma.clientPortfolio.findUnique({
      where: { id: id as string },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          include: { user: { select: { id: true, name: true, role: true, email: true } } },
        },
        clients: {
          include: { client: { select: { id: true, nomeRazaoSocial: true, cnpj: true, isActive: true } } },
        },
      },
    });

    if (!portfolio || !portfolio.isActive) {
      return NextResponse.json({ error: "Carteira não encontrada" }, { status: 404 });
    }

    // RBAC: Verificação de acesso
    const isAdmin = session.user.role === "ADMIN";
    const isOwner = portfolio.ownerUserId === session.user.id;
    const isMember = portfolio.members.some(m => m.userId === session.user.id);

    if (!isAdmin && !isOwner && !isMember) {
      return NextResponse.json({ error: "Acesso negado a esta carteira" }, { status: 403 });
    }

    return NextResponse.json(portfolio);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
