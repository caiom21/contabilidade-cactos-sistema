import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { uploadDocumentAdmin } from '@/lib/storage';
import { hasPermission } from '@/types/rbac';

export const POST = auth(async (req) => {
  const session = req.auth;
  console.log('[UPLOAD_API] Session:', session?.user?.email, 'Role:', session?.user?.role);
  
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!hasPermission(session.user.role, 'UPDATE', 'DEMANDS')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const path = formData.get('path') as string;
    const bucket = formData.get('bucket') as string;

    if (!file || !path || !bucket) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const data = await uploadDocumentAdmin(path, buffer, bucket, file.type);

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Storage upload API error:', error);
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 });
  }
});
