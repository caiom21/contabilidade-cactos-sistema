export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma } from '@/lib/db';

/** GET /api/audit/documents — Returns documents for the AuditDashboard */
export const GET = withAuth('READ', 'DOCUMENT', async (_req: any, _ctx: any, _session: any) => {
  const documents = await prisma.document.findMany({
    where: { archived: false },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id:               true,
      nfeAccessKey:     true,
      extraMetadata:    true,
      auditStatus:      true,
      calculatedIcms:   true,
      divergenceValue:  true,
      needsContestation: true,
      isReviewed:       true,
      reviewedAt:       true,
      systaxQueriedAt:  true,
      sourceType:       true,
      createdAt:        true,
    },
  });

  const serialized = documents.map((doc) => {
    const meta = (doc.extraMetadata as Record<string, unknown>) ?? {};
    return {
      id:                    doc.id,
      nfeAccessKey:          doc.nfeAccessKey ?? '',
      emitenteCnpj:          (meta.emitente_cnpj as string) ?? '00000000000000',
      emissaoAt:             (meta.emissao_at as string) ?? doc.createdAt.toISOString(),
      valor_total_centavos:  meta.valor_total_centavos ?? 0,
      icms_origem_centavos:  meta.icms_origem_centavos ?? 0,
      // BigInt fields serialized as strings to survive JSON (client converts back)
      calculated_icms:       doc.calculatedIcms?.toString() ?? '0',
      divergence_value:      doc.divergenceValue?.toString() ?? '0',
      auditStatus:           doc.auditStatus,
      isReviewed:            doc.isReviewed,
      reviewedAt:            doc.reviewedAt?.toISOString() ?? null,
      needsContestation:     doc.needsContestation,
      systaxQueriedAt:       doc.systaxQueriedAt?.toISOString() ?? null,
      sourceType:            doc.sourceType,
    };
  });

  return NextResponse.json(serialized);
});
