export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { BatchAuditService } from '@/audit/BatchAuditService';
import { withAuth } from '@/lib/auth/withAuth';

const svc = new BatchAuditService();

/** PATCH /api/audit/batch/review — Marks documents as reviewed */
export const PATCH = withAuth('UPDATE', 'DOCUMENT', async (req: NextRequest, _ctx: any, session: any) => {
  const body = await req.json() as { documentIds?: string[] };

  if (!Array.isArray(body.documentIds) || body.documentIds.length === 0) {
    return NextResponse.json({ error: 'documentIds is required and must be a non-empty array' }, { status: 400 });
  }

  const count = await svc.markAsReviewed({
    documentIds: body.documentIds,
    userId:      session.user.id,
  });

  return NextResponse.json({ marked: count });
});
