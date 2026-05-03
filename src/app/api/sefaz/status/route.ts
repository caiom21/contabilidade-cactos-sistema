import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json(
        { error: "clientId é obrigatório" },
        { status: 400 }
      );
    }

    // Look for client configurations
    const config = await prisma.clientConfiguration.findUnique({
      where: { clientId },
    });

    if (!config || !config.autoCaptureSefaz) {
      return NextResponse.json({
        status: "pending",
        message: "Captura não configurada para este cliente.",
      });
    }

    // Check certificate validity
    const cert = await prisma.digitalCertificate.findUnique({
      where: { clientId },
    });

    if (!cert || cert.expiryDate < new Date()) {
      return NextResponse.json({
        status: "error",
        message: "Certificado A1 Expirado ou Inválido",
      });
    }

    return NextResponse.json({
      status: "connected",
      message: "Operante e Conectado",
      validUntil: cert.expiryDate,
    });
  } catch (error: any) {
    console.error("[SefazStatusError]", error);
    return NextResponse.json(
      { status: "error", message: "Erro ao consultar status." },
      { status: 500 }
    );
  }
}
