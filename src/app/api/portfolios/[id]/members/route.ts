export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { z } from "zod";

import { PortfolioPermissionLevel } from "@prisma/client";

const AddMemberSchema = z.object({
  userId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, { message: "ID de usuário inválido (UUID esperado)" }),
  permissionLevel: z.nativeEnum(PortfolioPermissionLevel, { errorMap: () => ({ message: "Nível de permissão inválido" }) }),
});

// POST /api/portfolios/[id]/members — Adicionar Membro
export const POST = withAuth("CREATE", "PORTFOLIO", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem adicionar membros" }, { status: 403 });
    }

    const { id: portfolioId } = (await ctx.params) as { id: string };
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(portfolioId)) {
      return NextResponse.json({ error: "Identificador de carteira inválido" }, { status: 400 });
    }

    const body = await req.json();
    const validation = AddMemberSchema.safeParse(body);

    if (!validation.success) {
      const details = validation.error.format();
      console.error("[POST /portfolios/[id]/members] Validation failed:", JSON.stringify(details), "Body received:", JSON.stringify(body));
      return NextResponse.json({ 
        error: "Dados inválidos", 
        details,
        receivedBody: body // Help debug what was actually received
      }, { status: 400 });
    }

    const { userId, permissionLevel } = validation.data;
    const { prisma } = await import("@/lib/db");

    // Verificar se já é membro
    const existing = await prisma.portfolioMember.findUnique({
      where: { portfolioId_userId: { portfolioId: portfolioId as string, userId } }
    });

    if (existing) {
      return NextResponse.json({ error: "Usuário já é membro desta carteira" }, { status: 409 });
    }

    const member = await prisma.portfolioMember.create({
      data: {
        portfolioId: portfolioId as string,
        userId,
        permissionLevel,
        grantedById: session.user.id
      },
      include: { user: { select: { name: true } } }
    });

    await createAuditLog({
      userId: session.user.id,
      action: "ADD_MEMBER",
      resource: "PORTFOLIO",
      details: { portfolioId, memberUserId: userId, memberName: member.user.name, permissionLevel },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
