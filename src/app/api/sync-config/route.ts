import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const config = await prisma.userSyncConfig.findUnique({
      where: { userId: session.user.id }
    });

    return NextResponse.json({ data: config });
  } catch (error) {
    console.error('Error fetching sync config:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { localPath, deviceOs } = body;

    if (!localPath) {
      return NextResponse.json({ error: 'localPath is required' }, { status: 400 });
    }

    const config = await prisma.userSyncConfig.upsert({
      where: { userId: session.user.id },
      update: { localPath, deviceOs, lastHeartbeatAt: new Date() },
      create: { userId: session.user.id, localPath, deviceOs }
    });

    return NextResponse.json({ data: config });
  } catch (error) {
    console.error('Error saving sync config:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
