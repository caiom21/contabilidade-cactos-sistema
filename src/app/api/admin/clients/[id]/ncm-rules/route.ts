/**
 * @since v3.4 — NcmClientRule API (Golden Rules)
 * CRUD for per-client NCM exceptions that override the Fiscal Dispatcher's
 * automatic fiscal classification.
 *
 * Security: Requires ADMIN role (withAuth 'MANAGE', 'CLIENT').
 * Validates NCM format (8 digits) and finalidadeCompra enum via Zod.
 * All endpoints validate clientId implicitly via Prisma (cascading FK).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { withAuth } from '@/lib/auth/withAuth';

const CreateRuleSchema = z.object({
  ncm:              z.string().regex(/^\d{8}$/, 'NCM deve ter exatamente 8 dígitos numéricos'),
  finalidadeCompra: z.enum(['REVENDA', 'USO_CONSUMO', 'ATIVO_FIXO', 'MATERIA_PRIMA']),
  observacao:       z.string().max(500).optional(),
});

type ClientIdParams = { id: string };

// ── GET /api/admin/clients/[id]/ncm-rules ─────────────────────────────────────
export const GET = withAuth<ClientIdParams>(
  'READ',
  'CLIENT',
  async (req: NextRequest, ctx, _session) => {
    const { id: clientId } = await ctx.params;

    const rules = await prisma.ncmClientRule.findMany({
      where:   { clientId },
      orderBy: { ncm: 'asc' },
    });

    return NextResponse.json({ rules });
  }
);

// ── POST /api/admin/clients/[id]/ncm-rules ────────────────────────────────────
export const POST = withAuth<ClientIdParams>(
  'MANAGE',
  'CLIENT',
  async (req: NextRequest, ctx, _session) => {
    const { id: clientId } = await ctx.params;

    const body  = await req.json();
    const input = CreateRuleSchema.safeParse(body);
    if (!input.success) {
      return NextResponse.json({ error: input.error.flatten() }, { status: 400 });
    }

    const rule = await prisma.ncmClientRule.upsert({
      where: {
        clientId_ncm: { clientId, ncm: input.data.ncm },
      },
      update: {
        finalidadeCompra: input.data.finalidadeCompra,
        observacao:       input.data.observacao ?? null,
      },
      create: {
        clientId,
        ncm:              input.data.ncm,
        finalidadeCompra: input.data.finalidadeCompra,
        observacao:       input.data.observacao ?? null,
      },
    });

    return NextResponse.json({ rule }, { status: 201 });
  }
);

// ── DELETE /api/admin/clients/[id]/ncm-rules?ncm=XXXXXXXX ────────────────────
export const DELETE = withAuth<ClientIdParams>(
  'MANAGE',
  'CLIENT',
  async (req: NextRequest, ctx, _session) => {
    const { id: clientId } = await ctx.params;
    const ncm = req.nextUrl.searchParams.get('ncm');

    if (!ncm || !/^\d{8}$/.test(ncm)) {
      return NextResponse.json(
        { error: 'Parâmetro ncm inválido — deve ter 8 dígitos numéricos' },
        { status: 400 }
      );
    }

    try {
      await prisma.ncmClientRule.delete({
        where: { clientId_ncm: { clientId, ncm } },
      });
      return NextResponse.json({ ok: true });
    } catch {
      return NextResponse.json(
        { error: 'Regra não encontrada para este cliente e NCM' },
        { status: 404 }
      );
    }
  }
);
