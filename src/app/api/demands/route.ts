import { NextResponse, NextRequest } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { DemandService } from '@/lib/services/DemandService';
import { DemandStatus } from '@prisma/client';
import { prisma } from '@/lib/db';

export const GET = withAuth("READ", "DEMANDS", async (req, ctx, session) => {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') as DemandStatus | undefined;
  const sectorId = searchParams.get('sectorId') || undefined;
  const clientId = searchParams.get('clientId') || undefined;
  const responsibleId = searchParams.get('responsibleId') || undefined;
  const searchTerm = searchParams.get('searchTerm') || undefined;

  try {
    let allowedSectorIds: string[] | undefined = undefined;

    if (session.user.role !== 'ADMIN' && session.user.role !== 'MASTER') {
      const userSectors = await prisma.userSector.findMany({
        where: { userId: session.user.id },
        select: { sectorId: true }
      });
      allowedSectorIds = userSectors.map(us => us.sectorId);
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
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao listar demandas' }, { status: 500 });
  }
});

// POST /api/demands
export const POST = withAuth("CREATE", "DEMANDS", async (req, ctx, session) => {
  try {
    const body = await req.json();
    let responsibleIds = body.responsibleIds || [];

    // Lógica de Broadcast
    if (body.broadcastType && body.targetId) {
      const { SectorService } = await import('@/lib/services/SectorService');
      const resolvedIds = await SectorService.resolveGroupMembers(body.broadcastType, body.targetId);
      responsibleIds = Array.from(new Set([...responsibleIds, ...resolvedIds]));
    }

    const demand = await DemandService.createDemand({
      ...body,
      responsibleIds,
      requesterId: session.user.id,
      tenantId: session.user.tenantId,
      deadline: new Date(body.deadline),
    });
    return NextResponse.json(demand);
  } catch (error) {
    console.error('Error creating demand:', error);
    return NextResponse.json({ error: 'Erro ao criar demanda' }, { status: 500 });
  }
});
