import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { DemandService } from '@/lib/services/DemandService';
import { prisma } from '@/lib/db';

export const GET = withAuth("READ", "DEMANDS", async (req, { params }) => {
  const { id } = await params as { id: string };
  try {
    const demand = await prisma.demand.findUnique({
      where: { id },
      include: {
        client: true,
        sector: true,
        requester: {
          select: { id: true, name: true, email: true },
        },
        assignees: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            }
          }
        },
        history: {
          include: { 
            user: {
              select: { id: true, name: true }
            }
          },
          orderBy: { createdAt: 'desc' },
        },
        attachments: true,
      },
    });

    if (!demand) {
      return NextResponse.json({ error: 'Demanda não encontrada' }, { status: 404 });
    }

    return NextResponse.json(demand);
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao buscar demanda' }, { status: 500 });
  }
});

export const PATCH = withAuth("UPDATE", "DEMANDS", async (req, { params }, session) => {
  const { id } = await params as { id: string };
  try {
    const body = await req.json();
    const { status, notes } = body;

    if (!status) {
      return NextResponse.json({ error: 'Status é obrigatório' }, { status: 400 });
    }

    const demand = await DemandService.updateStatus(id, status, session.user.id, notes);
    return NextResponse.json(demand);
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao atualizar demanda' }, { status: 500 });
  }
});
