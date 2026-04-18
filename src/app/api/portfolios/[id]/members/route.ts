export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { AddMemberSchema, UpdateMemberSchema } from "@/lib/validators/portfolio.schema";
import { clearPermissionCache } from "@/lib/rbac/access-control";

// GET /api/portfolios/[id]/members
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const { prisma } = await import("@/lib/db");
    const members = await prisma.portfolioMember.findMany({
      where: { portfolioId: id as string },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        grantedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(members);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/portfolios/[id]/members
export const POST = withAuth("MANAGE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const validation = AddMemberSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/db");
    const member = await prisma.portfolioMember.create({
      data: {
        portfolioId: id as string,
        userId: validation.data.userId,
        permissionLevel: validation.data.permissionLevel,
        grantedById: session.user.id,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    clearPermissionCache();

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "PORTFOLIO_MEMBER",
      details: { portfolioId: id, memberId: member.id, userId: validation.data.userId },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
