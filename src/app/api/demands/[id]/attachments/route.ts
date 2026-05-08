import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { DemandService } from '@/lib/services/DemandService';
import { DEMAND_ATTACHMENTS_BUCKET, getPresignedUrl } from '@/lib/storage';

export const GET = withAuth("READ", "DEMAND", async (req, { params }) => {
  const { id } = await params as { id: string };
  try {
    const attachments = await DemandService.getAttachments(id);
    
    // Enrich with presigned URLs
    const enriched = await Promise.all(attachments.map(async (att) => ({
      ...att,
      url: await getPresignedUrl(att.storagePath, DEMAND_ATTACHMENTS_BUCKET)
    })));

    return NextResponse.json(enriched);
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao buscar anexos' }, { status: 500 });
  }
});

export const POST = withAuth("UPDATE", "DEMAND", async (req, { params }, session) => {
  const { id } = await params as { id: string };
  
  // Only ADMIN and MANAGER can upload attachments
  if (session.user.role !== 'ADMIN' && session.user.role !== 'MANAGER') {
    return NextResponse.json({ error: 'Apenas administradores podem adicionar anexos' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { fileName, fileSize, mimeType, storagePath } = body;

    if (!fileName || !storagePath) {
      return NextResponse.json({ error: 'Dados insuficientes para o anexo' }, { status: 400 });
    }

    const attachment = await DemandService.addAttachment({
      demandId: id,
      fileName,
      fileSize,
      mimeType,
      storagePath,
      uploadedById: session.user.id
    });

    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    console.error('Error adding attachment:', error);
    return NextResponse.json({ error: 'Erro ao adicionar anexo' }, { status: 500 });
  }
});
