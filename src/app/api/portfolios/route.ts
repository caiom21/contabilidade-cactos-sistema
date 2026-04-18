export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { CreatePortfolioSchema, UpdatePortfolioSchema } from "@/lib/validators/portfolio.schema";
import { getPortfoliosForUser } from "@/lib/rbac/portfolio";

// GET /api/portfolios
export const GET = withAuth("READ", "PORTFOLIO", async (req, _ctx, session) => {
  try {
    const portfolios = await getPortfoliosForUser(session.user.id);
    return NextResponse.json(portfolios);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/portfolios (ADMIN only via RBAC)
export const POST = withAuth("CREATE", "PORTFOLIO", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const validation = CreatePortfolioSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/db");
    const portfolio = await prisma.clientPortfolio.create({
      data: {
        name: validation.data.name,
        description: validation.data.description,
        ownerUserId: session.user.id,
      },
      include: {
        owner: { select: { id: true, name: true } },
        _count: { select: { clients: true, members: true } },
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "PORTFOLIO",
      details: { id: portfolio.id, name: portfolio.name },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(portfolio, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
