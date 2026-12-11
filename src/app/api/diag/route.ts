import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = withAuth("ALL", "ALL", async (_req, _ctx, session) => {
  if (session.user.role !== Role.MASTER && session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const diag: {
    timestamp: string;
    env: Record<string, boolean | string | undefined>;
    database: string;
  } = {
    timestamp: new Date().toISOString(),
    env: {
      hasDatabaseUrl: !!process.env.DATABASE_URL,
      hasAuthSecret: !!process.env.AUTH_SECRET,
      hasSefazKey: !!process.env.CERTIFICATE_MASTER_KEY,
      hasSefazAmbiente: !!process.env.SEFAZ_AMBIENTE,
      nodeEnv: process.env.NODE_ENV,
    },
    database: "checking...",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    diag.database = "OK";
  } catch {
    diag.database = "ERROR";
  }

  return NextResponse.json(diag);
});
