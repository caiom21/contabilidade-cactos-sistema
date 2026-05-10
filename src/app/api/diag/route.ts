import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const rawKey = process.env.CERTIFICATE_MASTER_KEY || "";
  const keyHash = crypto.createHash("sha256").update(rawKey.trim()).digest("hex");

  const diag: any = {
    timestamp: new Date().toISOString(),
    env: {
      hasDatabaseUrl: !!process.env.DATABASE_URL,
      hasAuthSecret: !!process.env.AUTH_SECRET,
      hasSefazKey: !!process.env.CERTIFICATE_MASTER_KEY,
      keyHash: rawKey ? keyHash : "missing",
      hasSefazAmbiente: !!process.env.SEFAZ_AMBIENTE,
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
