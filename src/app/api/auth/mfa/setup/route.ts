import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authConfig } from "@/lib/auth/config";
import { generateMFASecret, generateQRCode } from "@/lib/auth/mfa";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await getServerSession(authConfig);
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, role: true, mfaEnabled: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (user.mfaEnabled) {
    return NextResponse.json(
      { error: "MFA already enabled" },
      { status: 400 }
    );
  }

  // Gerar secret e QR code
  const { secret, uri } = generateMFASecret(user.email);
  const qrCode = await generateQRCode(uri);

  // Salvar secret temporário (será confirmado depois)
  await prisma.user.update({
    where: { id: session.user.id },
    data: { mfaSecret: secret },
  });

  return NextResponse.json({
    secret,
    qrCode,
    message: "Escaneie o QR Code no Google Authenticator",
  });
}
