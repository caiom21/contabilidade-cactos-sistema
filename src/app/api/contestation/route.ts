export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma } from '@/lib/db';

/**
 * GET /api/contestation
 *
 * Lists contestation drafts for the current user's clients.
 */
export const GET = withAuth('READ', 'DOCUMENT', async (req: NextRequest, _ctx: any, session: any) => {
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get('clientId');

  const drafts = await prisma.contestationDraft.findMany({
    where: {
      ...(clientId ? { clientId } : {}),
      // If not ADMIN, only see drafts for clients where the user is the responsible person
      ...(session.user.role !== 'ADMIN' ? {
        document: {
          client: {
            responsibleUserId: session.user.id
          }
        }
      } : {})
    },
    include: {
      document: {
        include: {
          client: {
            select: {
              nomeRazaoSocial: true
            }
          }
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  return NextResponse.json(drafts);
});
