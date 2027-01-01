import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { SectorService } from "@/lib/services/SectorService";
import { z } from "zod";

const SyncMembersSchema = z.object({
  userIds: z.array(
    z
      .string()
      .regex(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        "Invalid UUID format"
      )
  ),
});

// GET /api/portfolios/[id]/members
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx) => {
  try {
    const { id } = (await ctx.params) as { id: string };
    const members = await SectorService.getPortfolioMembers(id);
    return NextResponse.json(members);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Erro ao carregar membros" },
      { status: 500 }
    );
  }
});

// POST /api/portfolios/[id]/members
export const POST = withAuth(
  "UPDATE",
  "PORTFOLIO",
  async (req, ctx, session) => {
    try {
      if (session.user.role !== "ADMIN" && session.user.role !== "MASTER") {
        return NextResponse.json(
          { error: "Apenas administradores podem gerenciar membros" },
          { status: 403 }
        );
      }

      const { id } = (await ctx.params) as { id: string };
      const body = await req.json();
      const validation = SyncMembersSchema.safeParse(body);

      if (!validation.success) {
        return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
      }

      await SectorService.syncPortfolioMembers(id, validation.data.userIds);
      return NextResponse.json({ message: "Membros atualizados com sucesso" });
    } catch (error) {
      console.error(error);
      return NextResponse.json(
        { error: "Erro ao atualizar membros" },
        { status: 500 }
      );
    }
  }
);
