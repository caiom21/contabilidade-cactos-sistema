export const dynamic = 'force-dynamic';

/**
 * POST /api/contestation/batch-pdf
 *
 * Generates a batch contestation PDF from ContestationDraft records.
 * Returns the PDF as a direct download (application/pdf) — no Storage intermediary.
 *
 * Security contract (SDD v11.0):
 *   - Requires authentication via withAuth (RBAC: READ / DOCUMENT)
 *   - Body validated with Zod before any DB access
 *   - Mandatory clientId filter ensures multitenant isolation
 *   - No temp files written to disk (pure in-memory buffer)
 *   - Audit log recorded on every successful generation
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma } from '@/lib/db';
import { ContestationPdfComposer, ContestationDraftRow } from '@/lib/pdf/ContestationPdfComposer';
import { createAuditLog as logAudit } from '@/lib/db/audit';

// ─── Request Schema ───────────────────────────────────────────────────────────

const BatchPdfBodySchema = z.object({
  /** UUID of the client — enforces multitenant isolation */
  clientId: z.string().uuid({ message: 'clientId must be a valid UUID' }),
  /**
   * Optional subset of draft IDs. If omitted, all 'draft'-status records
   * for the given clientId are included.
   */
  draftIds: z.array(z.string().uuid()).optional(),
});

type BatchPdfBody = z.infer<typeof BatchPdfBodySchema>;

// ─── Composer instance (stateless — safe to share) ───────────────────────────

const composer = new ContestationPdfComposer();

// ─── Route Handler ────────────────────────────────────────────────────────────

export const POST = withAuth('READ', 'DOCUMENT', async (req: NextRequest, _ctx: any, session: any) => {

  // 1. Parse + validate body
  let body: BatchPdfBody;
  try {
    const rawBody = await req.json();
    body = BatchPdfBodySchema.parse(rawBody);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request body', issues: err.issues },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { clientId, draftIds } = body;

  // 2. Verify the requesting user has access to this client
  //    (additional guard beyond RBAC — prevents cross-client access)
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      // ACCOUNTANT sees own clients; ADMIN sees all
      ...(session.user.role !== 'ADMIN' && {
        responsibleUserId: session.user.id,
      }),
    },
    select: { id: true, nomeRazaoSocial: true },
  });

  if (!client) {
    return NextResponse.json(
      { error: 'Client not found or access denied' },
      { status: 404 },
    );
  }

  // 3. Fetch contestation drafts (multitenant-safe: always filter by clientId)
  const drafts = await prisma.contestationDraft.findMany({
    where: {
      clientId,
      status: 'draft',
      ...(draftIds && draftIds.length > 0 ? { id: { in: draftIds } } : {}),
    },
    include: {
      document: {
        select: {
          fileName:      true,
          accessKey:     true,
          nfeAccessKey:  true,
          extraMetadata: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (drafts.length === 0) {
    return NextResponse.json(
      { error: 'No contestation drafts found for the given clientId and filters' },
      { status: 404 },
    );
  }

  // 4. Compose PDF in memory
  let pdfBuffer: Uint8Array;
  try {
    const draftRows: ContestationDraftRow[] = drafts.map(d => ({
      id:              d.id,
      documentId:      d.documentId,
      clientId:        d.clientId,
      icmsDestacado:   d.icmsDestacado,
      icmsCorreto:     d.icmsCorreto,
      divergencia:     d.divergencia,
      fundamentoLegal: d.fundamentoLegal,
      textoRascunho:   d.textoRascunho,
      createdAt:       d.createdAt,
      document:        d.document
        ? {
            fileName:      d.document.fileName,
            accessKey:     d.document.accessKey ?? null,
            nfeAccessKey:  d.document.nfeAccessKey ?? null,
            extraMetadata: (d.document.extraMetadata as Record<string, unknown> | null) ?? null,
          }
        : undefined,
    }));

    pdfBuffer = await composer.compose(draftRows, client.nomeRazaoSocial);
  } catch (err) {
    console.error('[batch-pdf] Composition error:', err);
    return NextResponse.json({ error: 'Failed to generate PDF' }, { status: 500 });
  }

  // 5. Audit log
  const totalDivergencia = drafts.reduce((acc, d) => acc + d.divergencia, 0n);
  try {
    await logAudit({
      userId:   session.user.id,
      action:   'DOCUMENT_CREATED',
      resource: `CONTESTATION_BATCH:${clientId}`,
      details: {
        event:                    'BATCH_CONTESTATION_PDF',
        client_id:                clientId,
        draft_count:              drafts.length,
        draft_ids:                drafts.map(d => d.id),
        total_divergence_centavos: String(totalDivergencia), // BigInt → string for JSON safety
      },
      ipAddress: req.headers.get('x-forwarded-for') ?? 'unknown',
      userAgent: req.headers.get('user-agent') ?? 'unknown',
    });
  } catch (auditErr) {
    // Non-fatal: log failure should not block PDF delivery
    console.error('[batch-pdf] Audit log error:', auditErr);
  }

  // 6. Return PDF as direct download
  const date     = new Date().toISOString().slice(0, 10);
  const filename = `contestacao-lote-${date}.pdf`;

  return new NextResponse(Buffer.from(pdfBuffer), {
    status:  200,
    headers: {
      'Content-Type':        'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length':      String(pdfBuffer.byteLength),
      // No caching — PDF is generated fresh each time
      'Cache-Control':       'no-store',
    },
  });
});
