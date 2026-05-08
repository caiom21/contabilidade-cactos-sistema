export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";

// GET /api/clients/[id]/portfolios
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const resolvedParams = await ctx.params;
    const clientId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id;
    const { prisma } = await import("@/lib/db");
    const { getPortfoliosForUser } = await import("@/lib/rbac/portfolio");

    // Obter carteiras acessíveis pelo usuário
    const userPortfolios = await getPortfoliosForUser(session.user.id);
    const userPortfolioIds = userPortfolios.map(p => p.id);

    // Filtrar carteiras que contenham o cliente e que o usuário tenha acesso
    const clientPortfolios = await prisma.clientPortfolio.findMany({
      where: {
        id: { in: userPortfolioIds },
        isActive: true,
        clients: {
          some: { clientId }
        }
      },
      include: {
        _count: { select: { clients: true, members: true } }
      },
      orderBy: { name: "asc" }
    });

    return NextResponse.json(clientPortfolios);
  } catch (error) {
    console.error("[API_CLIENT_PORTFOLIOS]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
