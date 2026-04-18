export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { verifyTOTP } from "@/lib/auth/mfa";
// prisma import moved inside handlers to avoid build errors
import { createAuditLog } from "@/lib/db/audit";
import { z } from "zod";

const verifySchema = z.object({
  token: z.string().length(6).regex(/^\d+$/),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const validated = verifySchema.safeParse(body);

  if (!validated.success) {
    return NextResponse.json(
      { error: "Invalid token format" },
      { status: 400 }
    );
  }

  const { prisma } = await import("@/lib/db");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { mfaSecret: true, mfaEnabled: true },
  });

  if (!user?.mfaSecret) {
    return NextResponse.json(
      { error: "MFA not initialized" },
      { status: 400 }
    );
  }

  const valid = verifyTOTP(user.mfaSecret, validated.data.token);

  if (!valid) {
    return NextResponse.json({ error: "Invalid code" }, { status: 400 });
  }

  // Ativar MFA
  await prisma.user.update({
    where: { id: session.user.id },
    data: { mfaEnabled: true },
  });

  // Log de auditoria com hash encadeado
  await createAuditLog({
    userId: session.user.id,
    action: "MFA_ENABLED",
    resource: "AUTH",
    details: {},
    ipAddress: req.headers.get("x-forwarded-for"),
    userAgent: req.headers.get("user-agent"),
  });

  return NextResponse.json({
    success: true,
    message: "MFA ativado com sucesso",
  });
}
