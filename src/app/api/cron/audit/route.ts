import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { runCactosAudit } from '@/audit/run-cactos-audit';

export const maxDuration = 300; // 5 minutos (Vercel Pro)

export async function POST(request: Request) {
  // Segurança básica: verificar se a chamada vem do cron scheduler
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Buscar até 5 jobs pendentes para processar em batch
    const pendingJobs = await prisma.auditJob.findMany({
      where: {
        status: 'pending',
        scheduledAt: { lte: new Date() }
      },
      take: 5,
      orderBy: { createdAt: 'asc' }
    });

    if (pendingJobs.length === 0) {
      return NextResponse.json({ message: 'No pending audit jobs.' });
    }

    const results = [];

    for (const job of pendingJobs) {
      try {
        // Obter UF e ClientId
        const document = await prisma.document.findUnique({
          where: { id: job.documentId },
          select: { selectedUf: true, clientId: true }
        });
        
        if (!document) throw new Error('Document not found');
        
        const uf = document.selectedUf || 'PE';
        
        // v11.0 — Utiliza o motor proprietário sem dependência de scraping
        const result = await runCactosAudit(job.documentId, document.clientId, {
          ufDestino: uf
        });

        results.push({ documentId: job.documentId, status: result.auditStatus });
      } catch (error: any) {
        // Se falhar o job atual, marca como error e incrementa attempt
        await prisma.auditJob.update({
          where: { id: job.id },
          data: {
            status: job.attempt >= 2 ? 'error' : 'pending',
            attempt: job.attempt + 1,
            lastError: error.message || 'Unknown error',
            // Agenda para 3 minutos no futuro se falhou
            scheduledAt: job.attempt < 2 ? new Date(Date.now() + 3 * 60 * 1000) : job.scheduledAt
          }
        });
        results.push({ documentId: job.documentId, status: 'failed', error: error.message });
      }
    }

    return NextResponse.json({ message: 'Audit jobs processed', results });

  } catch (error: any) {
    console.error('Audit Cron Error:', error);
    return NextResponse.json({ error: 'Internal Server Error', details: error.message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return POST(request);
}
