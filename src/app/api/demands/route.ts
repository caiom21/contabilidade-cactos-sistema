import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { DemandService } from "@/lib/services/DemandService";
import { DemandStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createDemandSchema } from "@/lib/validations/demand";

export const GET = withAuth("READ", "DEMANDS", async (req, ctx, session) => {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") as DemandStatus | undefined;
  const sectorId = searchParams.get("sectorId") || undefined;
  const clientId = searchParams.get("clientId") || undefined;
  const responsibleId = searchParams.get("responsibleId") || undefined;
  const searchTerm = searchParams.get("searchTerm") || undefined;

  try {
    let allowedSectorIds: string[] | undefined = undefined;

    if (session.user.role !== "ADMIN" && session.user.role !== "MASTER") {
      const userSectors = await prisma.userSector.findMany({
        where: { userId: session.user.id },
        select: { sectorId: true },
      });
      allowedSectorIds = userSectors.map((us) => us.sectorId);
    }

    const demands = await DemandService.listDemands({
      status,
      sectorId,
      clientId,
      responsibleId,
      searchTerm,
      allowedSectorIds,
    });
    return NextResponse.json(demands);
  } catch {
    return NextResponse.json(
      { error: "Erro ao listar demandas" },
      { status: 500 }
    );
  }
});

// POST /api/demands
export const POST = withAuth("CREATE", "DEMANDS", async (req, ctx, session) => {
  try {
    const body = await req.json();
    const validation = createDemandSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const { broadcastType, targetId, ...demandData } = validation.data;
    let responsibleIds = [...new Set(demandData.responsibleIds)];

    // Lógica de Broadcast
    if (broadcastType && targetId) {
      const { SectorService } = await import("@/lib/services/SectorService");
      const resolvedIds = await SectorService.resolveGroupMembers(
        broadcastType,
        targetId
      );
      responsibleIds = [...new Set([...responsibleIds, ...resolvedIds])];
    }

    const activeUsers = await prisma.user.findMany({
      where: {
        id: { in: responsibleIds },
        tenantId: session.user.tenantId,
        isActive: true,
      },
      select: { id: true },
    });
    const activeUserIds = new Set(activeUsers.map((user) => user.id));
    const invalidSelectedUser = demandData.responsibleIds.some(
      (userId) => !activeUserIds.has(userId)
    );
    if (invalidSelectedUser) {
      return NextResponse.json(
        {
          error:
            "Um ou mais usuários selecionados não estão disponíveis para atribuição",
        },
        { status: 400 }
      );
    }

    responsibleIds = responsibleIds.filter((userId) =>
      activeUserIds.has(userId)
    );
    if (responsibleIds.length === 0) {
      return NextResponse.json(
        {
          error:
            "O destino selecionado não possui usuários ativos para atribuição",
        },
        { status: 400 }
      );
    }

    const demand = await DemandService.createDemand({
      ...demandData,
      responsibleIds,
      requesterId: session.user.id,
      tenantId: session.user.tenantId,
    });
    return NextResponse.json(demand);
  } catch (error) {
    console.error("Error creating demand:", error);
    return NextResponse.json(
      { error: "Erro ao criar demanda" },
      { status: 500 }
    );
  }
});
