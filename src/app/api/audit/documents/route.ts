export const dynamic = 'force-dynamic';
import { NextResponse }  from 'next/server';
import { withAuth }      from '@/lib/auth/withAuth';
import { prisma }        from '@/lib/db';

/**
 * GET /api/audit/documents
 * Returns documents for the AuditDashboard v2.
 *
 * @since v11.0 — adds recoveryOpportunity, decretoAplicado, regimeTributario
 */
export const GET = withAuth('READ', 'DOCUMENT', async (_req: any, _ctx: any, _session: any) => {
  const documents = await prisma.document.findMany({
    where:   { archived: false },
    orderBy: { createdAt: 'desc' },
    take:    500,
    select: {
      id:                  true,
      nfeAccessKey:        true,
      extraMetadata:       true,
      auditStatus:         true,
      calculatedIcms:      true,
      divergenceValue:     true,
      needsContestation:   true,
      isReviewed:          true,
      reviewedAt:          true,
      sourceType:          true,
      createdAt:           true,
      // v11.0 — new audit fields
      recoveryOpportunity: true,
      decretoAplicado:     true,
      client: {
        select: {
          configuration: {
            select: { regimeTributario: true },
          },
        },
      },
    },
  });

  const serialized = documents.map((doc) => {
    const meta = (doc.extraMetadata as Record<string, unknown>) ?? {};
    return {
      id:                   doc.id,
      nfeAccessKey:         doc.nfeAccessKey ?? '',
      emitenteCnpj:         (meta.emitente_cnpj as string) ?? '00000000000000',
      emissaoAt:            (meta.emissao_at as string) ?? doc.createdAt.toISOString(),
      // BigInt fields serialized as strings — client converts back with BigInt()
      valorNotaCentavos:    String(meta.valor_total_centavos ?? '0'),
      icmsXmlCentavos:      String(meta.icms_origem_centavos ?? '0'),
      icmsCalculadoCentavos: doc.calculatedIcms?.toString()  ?? '0',
      divergenceCentavos:   doc.divergenceValue?.toString()  ?? '0',
      auditStatus:          doc.auditStatus,
      isReviewed:           doc.isReviewed,
      reviewedAt:           doc.reviewedAt?.toISOString() ?? null,
      needsContestation:    doc.needsContestation,
      sourceType:           doc.sourceType,
      // v11.0
      recoveryOpportunity:  doc.recoveryOpportunity,
      decretoAplicado:      doc.decretoAplicado ?? null,
      regimeTributario:     doc.client?.configuration?.regimeTributario ?? 'NORMAL',
    };
  });

  return NextResponse.json(serialized);
});
