import { prisma } from '@/lib/db';
import { AuditResult } from './types';

export async function persistAuditResult(auditResult: AuditResult, selectedUf: string) {
  await prisma.document.update({
    where: { id: auditResult.documentId },
    data: {
      selectedUf,
      calculatedIcms: auditResult.icmsCalculado,
      divergenceValue: auditResult.divergenciaCentavos,
      needsContestation: auditResult.needsContestation,
      auditStatus: auditResult.status,
    },
  });

  await prisma.auditJob.updateMany({
    where: { documentId: auditResult.documentId, status: 'running' },
    data: {
      status: auditResult.status,
      completedAt: new Date(),
    },
  });
}
