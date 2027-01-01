export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { z } from "zod";

const CreatePortfolioSchema = z.object({
  name: z.string().min(3).max(100),
  description: z.string().optional(),
  sectorId: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
    .optional(),
});

// GET /api/portfolios
export const GET = withAuth("READ", "PORTFOLIO", async (req, _ctx, session) => {
  try {
    const { getPortfoliosForUser } = await import("@/lib/rbac/portfolio");
    const portfolios = await getPortfoliosForUser(session.user.id);
    return NextResponse.json(portfolios);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
});

// POST /api/portfolios
export const POST = withAuth(
  "CREATE",
  "PORTFOLIO",
  async (req, _ctx, session) => {
    try {
      if (session.user.role !== "ADMIN" && session.user.role !== "MASTER") {
        return NextResponse.json(
          { error: "Apenas administradores podem criar portfólios" },
          { status: 403 }
        );
      }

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
          sectorId: validation.data.sectorId,
          ownerUserId: session.user.id,
          members: {
            create: {
              userId: session.user.id,
              permissionLevel: "MANAGE",
            },
          },
        },
      });

      await createAuditLog({
        userId: session.user.id,
        action: "CREATE",
        resource: "PORTFOLIO",
        details: { portfolioId: portfolio.id, name: portfolio.name },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json(portfolio, { status: 201 });
    } catch (error) {
      console.error(error);
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);
