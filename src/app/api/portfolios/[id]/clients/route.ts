export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { AssignClientsSchema } from "@/lib/validators/portfolio.schema";
import { clearPermissionCache } from "@/lib/rbac/access-control";

// GET /api/portfolios/[id]/clients
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const { prisma } = await import("@/lib/db");
    const assignments = await prisma.clientPortfolioAssignment.findMany({
      where: { portfolioId: id as string },
      include: {
        client: { select: { id: true, nomeRazaoSocial: true, cnpj: true, isActive: true } },
      },
      orderBy: { assignedAt: "desc" },
    });
    return NextResponse.json(assignments.map((a) => a.client));
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/portfolios/[id]/clients (assign clients)
export const POST = withAuth("MANAGE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const validation = AssignClientsSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/db");
    const assigns = await prisma.clientPortfolioAssignment.createMany({
      data: validation.data.clientIds.map((clientId) => ({
        portfolioId: id as string,
        clientId,
        assignedById: session.user.id,
      })),
      skipDuplicates: true,
    });

    clearPermissionCache();

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "PORTFOLIO_CLIENT",
      details: { portfolioId: id, clientIds: validation.data.clientIds, count: assigns.count },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ assigned: assigns.count }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
