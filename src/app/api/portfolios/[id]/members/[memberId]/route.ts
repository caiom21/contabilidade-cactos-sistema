export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";

// DELETE /api/portfolios/[id]/members/[memberId] — Remover membro da carteira
export const DELETE = withAuth(
  "DELETE",
  "PORTFOLIO",
  async (req, ctx, session) => {
    try {
      if (session.user.role !== "ADMIN" && session.user.role !== "MASTER") {
        return NextResponse.json(
          { error: "Apenas administradores podem remover membros" },
          { status: 403 }
        );
      }

      const { id: portfolioId, memberId } = (await ctx.params) as {
        id: string;
        memberId: string;
      };

      // Validate UUIDs — SDD v6.0
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(portfolioId) || !uuidRegex.test(memberId)) {
        return NextResponse.json(
          { error: "Identificador inválido (UUID esperado)" },
          { status: 400 }
        );
      }

      const { prisma } = await import("@/lib/db");

      // Buscar o membro pelo ID do registro PortfolioMember
      const member = await prisma.portfolioMember.findUnique({
        where: { id: memberId },
        include: {
          user: { select: { id: true, name: true } },
          portfolio: { select: { ownerUserId: true } },
        },
      });

      if (!member || member.portfolioId !== portfolioId) {
        return NextResponse.json(
          { error: "Membro não encontrado nesta carteira" },
          { status: 404 }
        );
      }

      // Impedir remoção do owner da carteira
      if (member.userId === member.portfolio.ownerUserId) {
        return NextResponse.json(
          { error: "O responsável pela carteira não pode ser removido" },
          { status: 409 }
        );
      }

      await prisma.portfolioMember.delete({ where: { id: memberId } });

      await createAuditLog({
        userId: session.user.id,
        action: "REMOVE_MEMBER",
        resource: "PORTFOLIO",
        details: {
          portfolioId,
          memberId,
          removedUserId: member.userId,
          removedUserName: member.user.name,
        },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json({ success: true }, { status: 200 });
    } catch (error) {
      console.error("[DELETE /portfolios/[id]/members/[memberId]]", error);
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);
