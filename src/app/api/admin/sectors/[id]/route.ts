import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { SectorService } from '@/lib/services/SectorService';

export const GET = withAuth('READ', 'SECTORS', async (req, { params }) => {
  try {
    const resolvedParams = await params;
    const id = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id;
    const sector = await SectorService.getSectorDetails(id as string);
    
    if (!sector) {
      return NextResponse.json({ error: 'Setor não encontrado' }, { status: 404 });
    }
    
    return NextResponse.json(sector);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
});
