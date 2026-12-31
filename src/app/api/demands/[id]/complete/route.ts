import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { DemandService } from '@/lib/services/DemandService';
import { DemandAlertService } from '@/services/demand-alert-service';
import { DemandStatus } from '@prisma/client';

export const POST = withAuth("UPDATE", "DEMANDS", async (req, ctx, session) => {
  const { id } = await ctx.params as { id: string };
  
  try {
    const body = await req.json();
    const { notes } = body;

    // 1. Cancelar alertas pendentes
    await DemandAlertService.cancelAlerts(id);

    // 2. Finalizar demanda
    const result = await DemandService.updateStatus(
      id,
      DemandStatus.FINALIZADA,
      session.user.id,
      notes
    );

    return NextResponse.json({ 
      success: true, 
      demand: result
    });
  } catch (error: any) {
    console.error('Error completing demand:', error);
    return NextResponse.json({ 
      error: error.message || 'Erro ao finalizar demanda' 
    }, { status: 500 });
  }
});
