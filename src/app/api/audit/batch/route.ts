export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { BatchAuditService } from '@/audit/BatchAuditService';
import { withAuth } from '@/lib/auth/withAuth';

const svc = new BatchAuditService();

/** POST /api/audit/batch — Audits an array of documentIds in bulk */
export const POST = withAuth('UPDATE', 'DOCUMENT', async (req: NextRequest, _ctx: any, session: any) => {
  const body = await req.json() as { documentIds?: string[] };

  if (!Array.isArray(body.documentIds) || body.documentIds.length === 0) {
    return NextResponse.json({ error: 'documentIds is required and must be a non-empty array' }, { status: 400 });
  }

  const result = await svc.runBatchAudit({
    documentIds: body.documentIds,
    userId:      session.user.id,
  });

  return NextResponse.json(result);
});
