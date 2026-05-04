/**
 * POST /api/documents/manual
 * @since v11.0 — Creates a Document from manual fiscal entry and auto-runs CactosAudit.
 *
 * This is the backend for ManualEntryForm.tsx.
 * All monetary inputs are in centavos (integers) — validated by Zod.
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma }   from '@/lib/db';
import { runCactosAudit } from '@/audit/run-cactos-audit';
import z from 'zod';

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const ManualEntrySchema = z.object({
  clientId:         z.string().uuid(),
  ncm:              z.string().min(4).max(8),
  cst:              z.string().max(3).optional(),
  cfop:             z.string().max(4).optional(),
  ufOrigem:         z.string().length(2).default('PE'),
  dhEmissao:        z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  regimeTributario: z.enum(['SIMPLES_NACIONAL', 'NORMAL', 'MEI']).default('NORMAL'),
  /** All monetary values in centavos (integer) */
  vBC:     z.number().int().min(0),
  vICMS:   z.number().int().min(0),
  vICMSST: z.number().int().min(0).default(0),
  vProd:   z.number().int().min(0).default(0),
  fileName: z.string().min(1).max(255),
});

export const POST = withAuth(
  'CREATE',
  'DOCUMENT',
  async (req: NextRequest, _ctx: any, session: any) => {
    const body = await req.json();
    const parsed = ManualEntrySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation error', details: parsed.error.format() },
        { status: 400 },
      );
    }

    const data = parsed.data;

    // ── Validate client access ───────────────────────────────────────────────
    const client = await prisma.client.findUnique({
      where:  { id: data.clientId },
      select: { id: true, cnpj: true },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    // ── Create Document ──────────────────────────────────────────────────────
    const dhEmissaoDate = new Date(data.dhEmissao);

    const document = await prisma.document.create({
      data: {
        clientId:    data.clientId,
        uploadedById: session.user.id,
        fileName:    data.fileName,
        mimeType:    'application/x-manual-entry',
        fileSize:    0,
        storagePath: `manual/${data.clientId}/${Date.now()}.json`,
        documentType: 'NF',
        parseStatus: 'manual',
        dueDate:     dhEmissaoDate,

        // BigInt financial columns
        bcIcms:    BigInt(data.vBC),
        vIcms:     BigInt(data.vICMS),
        vIcmsSt:   BigInt(data.vICMSST),
        totalValue: BigInt(data.vProd || data.vBC + data.vICMS + data.vICMSST),

        extraMetadata: {
          source:           'manual_entry',
          ncm:              data.ncm,
          cst:              data.cst,
          cfop:             data.cfop,
          uf_origem:        data.ufOrigem,
          uf_destino:       'PE',
          regime:           data.regimeTributario,
          emissao_at:       dhEmissaoDate.toISOString(),
          // Legacy keys expected by runCactosAudit adapter
          ncms_detectados:  [data.ncm],
          icms_origem_centavos:  data.vICMS,
          base_calculo_centavos: data.vBC,
          cst_icms:         data.cst ?? '000',
          cfop_value:       data.cfop ?? '5102',
          uf_emitente:      data.ufOrigem,
          regime_tributario: data.regimeTributario,
        } as any,

        auditStatus: 'pending',
      },
      select: { id: true },
    });

    // ── Auto-run audit in background ─────────────────────────────────────────
    // Fire-and-forget: we don't await so the response is instant
    runCactosAudit(document.id, data.clientId).catch(err =>
      console.error('[manual/route] runCactosAudit failed:', err),
    );


    return NextResponse.json({ documentId: document.id }, { status: 201 });
  },
);
