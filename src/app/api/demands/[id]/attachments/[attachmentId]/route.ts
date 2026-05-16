import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma } from '@/lib/db';
import { DEMAND_ATTACHMENTS_BUCKET, getPresignedUrl } from '@/lib/storage';

export const GET = withAuth("READ", "DEMANDS", async (req, { params }) => {
  const { id, attachmentId } = await params as { id: string, attachmentId: string };
  
  try {
    const attachment = await prisma.demandAttachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment || attachment.demandId !== id) {
      return NextResponse.json({ error: 'Anexo não encontrado' }, { status: 404 });
    }

    const signedUrl = await getPresignedUrl(attachment.storagePath, DEMAND_ATTACHMENTS_BUCKET);
    
    return NextResponse.redirect(signedUrl);
  } catch (error) {
    console.error('Error fetching attachment URL:', error);
    return NextResponse.json({ error: 'Erro ao buscar arquivo' }, { status: 500 });
  }
});
