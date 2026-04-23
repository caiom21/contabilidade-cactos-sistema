import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const start = Date.now();
    const userCount = await prisma.user.count();
    const duration = Date.now() - start;
    
    return NextResponse.json({ 
      ok: true, 
      userCount,
      durationMs: duration,
      env: {
        nodeEnv: process.env.NODE_ENV,
        hasAuthSecret: !!process.env.AUTH_SECRET,
        databaseUrl: process.env.DATABASE_URL ? process.env.DATABASE_URL.replace(/:[^:@]*@/, ":***@") : "MISSING",
      }
    });
  } catch (err: any) {
    return NextResponse.json({ 
      ok: false, 
      error: err.name,
      message: err.message,
      stack: err.stack,
      env: {
        nodeEnv: process.env.NODE_ENV,
        hasAuthSecret: !!process.env.AUTH_SECRET,
        databaseUrl: process.env.DATABASE_URL ? process.env.DATABASE_URL.replace(/:[^:@]*@/, ":***@") : "MISSING",
      }
    }, { status: 500 });
  }
}
