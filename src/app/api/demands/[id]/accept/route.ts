import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { DemandService } from '@/lib/services/DemandService';
import { acceptDemandSchema } from '@/lib/validations/demand';

export const POST = withAuth("UPDATE", "DEMANDS", async (req, ctx, session) => {
  const params = await ctx.params;
  const id = params.id as string;
  
  try {
    const body = await req.json();
    
    // Validar input com Zod
    const validation = acceptDemandSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ 
        error: 'Dados inválidos', 
        details: validation.error.format() 
      }, { status: 400 });
    }

    const { scheduledConclusion, observation } = validation.data;

    const result = await DemandService.acceptDemand(
      id,
      session.user.id,
      new Date(scheduledConclusion),
      observation
    );

    return NextResponse.json({ 
      success: true, 
      isFirst: result.isFirst 
    });
  } catch (error: any) {
    console.error('Error accepting demand:', error);
    return NextResponse.json({ 
      error: error.message || 'Erro ao aceitar demanda' 
    }, { status: 500 });
  }
});
