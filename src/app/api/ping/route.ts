import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const duration = Date.now() - start;

    return NextResponse.json({
      ok: true,
      durationMs: duration,
    });
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 500 }
    );
  }
}
