import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const diag: any = {
    timestamp: new Date().toISOString(),
    env: {
      hasAuthSecret: !!process.env.AUTH_SECRET,
      hasDatabaseUrl: !!process.env.DATABASE_URL,
      nodeEnv: process.env.NODE_ENV,
    },
    database: "checking...",
  };

  try {
    // Testar conexão simples com o banco
    const userCount = await prisma.user.count();
    diag.database = `OK (Users: ${userCount})`;
  } catch (e: any) {
    diag.database = `ERROR: ${e.message}`;
  }

  return NextResponse.json(diag);
}
