import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { SectorService } from "@/lib/services/SectorService";
import { z } from "zod";

const AddMembersSchema = z.object({
  userIds: z.array(z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID format")),
});

// GET /api/admin/sectors/[id]/members
export const GET = withAuth("READ", "USER", async (req, ctx) => {
  try {
    const { id } = (await ctx.params) as { id: string };
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode");

    if (mode === "available") {
      const users = await SectorService.getAvailableUsersForSector(id);
      return NextResponse.json(users);
    }

    const members = await SectorService.getSectorMembers(id);
    return NextResponse.json(members);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao carregar membros" }, { status: 500 });
  }
});

// POST /api/admin/sectors/[id]/members
export const POST = withAuth("CREATE", "USER", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem gerenciar membros" }, { status: 403 });
    }

    const { id } = (await ctx.params) as { id: string };
    const body = await req.json();
    const validation = AddMembersSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    await SectorService.addMembersToSector(id, validation.data.userIds);
    return NextResponse.json({ message: "Membros adicionados com sucesso" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao adicionar membros" }, { status: 500 });
  }
});

// DELETE /api/admin/sectors/[id]/members?userId=...
export const DELETE = withAuth("DELETE", "USER", async (req, ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem gerenciar membros" }, { status: 403 });
    }

    const { id } = (await ctx.params) as { id: string };
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Usuário não especificado" }, { status: 400 });
    }

    await SectorService.removeMemberFromSector(id, userId);
    return NextResponse.json({ message: "Membro removido com sucesso" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Erro ao remover membro" }, { status: 500 });
  }
});
