import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { SectorService } from '@/lib/services/SectorService';

/**
 * GET /api/admin/sectors
 * Lista todos os setores
 */
export const GET = withAuth('READ', 'SECTORS', async (_req, _ctx, session) => {
  try {
    const sectors = await SectorService.listSectors(session.user.tenantId);
    return NextResponse.json(sectors);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});

/**
 * POST /api/admin/sectors
 * Cria um novo setor
 */
export const POST = withAuth('CREATE', 'SECTORS', async (req, _ctx, session) => {
  try {
    const { name } = await req.json();
    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const sector = await SectorService.createSector(name, session.user.tenantId);
    return NextResponse.json(sector, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});
