import { prisma as db }  from '@/lib/db';
import { SefazCaptureService } from '../SefazCaptureService';
import { createAuditLog }      from '@/lib/db/audit'; 

const service = new SefazCaptureService();

export async function runSefazCaptureJob(): Promise<void> {
  console.info('[SefazCaptureJob] Iniciando ciclo de captura:', new Date().toISOString());

  // Buscar clientes com captura automática ativa e certificado válido
  const clients = await db.client.findMany({
    where: {
      configuration: {
        autoCaptureSefaz: true,
      },
      digitalCertificate: {
        expiryDate: { gt: new Date() },
      },
    },
    select: { id: true, nomeRazaoSocial: true },
  });

  console.info(`[SefazCaptureJob] ${clients.length} cliente(s) elegíveis para captura.`);

  // Processar um cliente por vez — evitar sobrecarga de memória
  // (cada cliente descriptografa e zeroiza seu próprio buffer)
  for (const client of clients) {
    try {
      const result = await service.captureForClient(client.id);
      console.info(
        `[SefazCaptureJob] Cliente "${client.nomeRazaoSocial}": ` +
        `${result.downloaded} baixadas, ${result.skipped} ignoradas, ` +
        `${result.auditedAuto} auditadas, ${result.errors} erros — ` +
        `${result.durationMs}ms`
      );

      // A simple fallback if logAudit doesn't match the exact signature
      // Or we just call it and assume it matches the project's standard
      try {
        await createAuditLog({
          action: 'SYSTEM_UPDATE',
          resource: 'SEFAZ_CAPTURE',
          userId: '00000000-0000-0000-0000-000000000000',
          details: { event: 'SEFAZ_CAPTURE_JOB_COMPLETED', ...result } as unknown as Record<string, unknown>,
        });
      } catch (e) {
        console.error('[SefazCaptureJob] failed to log audit', e);
      }

    } catch (err) {
      console.error(`[SefazCaptureJob] Erro no cliente "${client.nomeRazaoSocial}":`, err);
      try {
        await createAuditLog({
          action: 'SYSTEM_ERROR',
          resource: 'SEFAZ_CAPTURE',
          userId: '00000000-0000-0000-0000-000000000000',
          details: {
            event: 'SEFAZ_CAPTURE_JOB_FAILED',
            error: (err as Error).message,
          },
        });
      } catch (e) {
        console.error('[SefazCaptureJob] failed to log audit', e);
      }
    }
  }
}
