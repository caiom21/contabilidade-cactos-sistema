import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authConfig } from "@/lib/auth/config";
import { verifyTOTP } from "@/lib/auth/mfa";
import { prisma } from "@/lib/db";
import { z } from "zod";

const verifySchema = z.object({
  token: z.string().length(6).regex(/^\d+$/),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession(authConfig);
  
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

  // Log de auditoria
  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: "MFA_ENABLED",
      resource: "AUTH",
      details: {},
    },
  });

  return NextResponse.json({
    success: true,
    message: "MFA ativado com sucesso",
  });
}
