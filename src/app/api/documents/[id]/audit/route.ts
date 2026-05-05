/**
 * POST /api/documents/[id]/audit
 * Runs the proprietary CactosTaxEngine audit for a single fiscal document.
 *
 * @since v11.0 — Replaces Systax-based audit (v9.0).
 *                runCactosAudit() performs all calculations locally — zero external HTTP.
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { withAuth }        from '@/lib/auth/withAuth';
import { prisma }          from '@/lib/db';
import { runCactosAudit }  from '@/audit/run-cactos-audit';

export const POST = withAuth('UPDATE', 'DOCUMENT', async (req: NextRequest, ctx, session) => {
  try {
    const { id } = await ctx.params;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Document ID inválido' }, { status: 400 });
    }

    // Fetch the document to verify ownership and get clientId
    const document = await prisma.document.findUnique({
      where:  { id },
      select: { clientId: true, extraMetadata: true },
    });

    if (!document) {
      return NextResponse.json({ error: 'Documento não encontrado' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    
    // Map UI config to engine format
    const overrides: any = {
      ufDestino: "PE" // Foco inicial do sistema Cactos (PE)
    };
    if (body.regime === "SIMPLES") overrides.regimeTributario = "SIMPLES_NACIONAL";
    if (body.regime === "NORMAL")  overrides.regimeTributario = "NORMAL";

    // Run proprietary tax engine — no external HTTP calls
    const result = await runCactosAudit(id, document.clientId, overrides);

    return NextResponse.json({
      documentId:          result.documentId,
      auditStatus:         result.auditStatus,
      icmsXml:             result.icmsXml.toString(),
      icmsCalculado:       result.icmsCalculado.toString(),
      divergenciaCentavos: result.divergencia.toString(),
      divergenciaAbsoluta: result.divergenciaAbsoluta.toString(),
      needsContestation:   result.needsContestation,
      recoveryOpportunity: result.recoveryOpportunity,
      decretoAplicado:     result.decretoAplicado,
      warnings:            result.warnings,
      auditedAt:           result.auditedAt.toISOString(),
      engineVersion:       '11.0.0',
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha na auditoria fiscal';
    console.error('[POST /api/documents/[id]/audit]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
});
