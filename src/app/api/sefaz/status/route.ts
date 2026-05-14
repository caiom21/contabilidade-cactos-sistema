import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { userIsLeadForClient } from "@/lib/rbac/portfolio";

export const GET = withAuth("READ", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId");

    if (!clientId) {
      return NextResponse.json(
        { error: "clientId é obrigatório" },
        { status: 400 }
      );
    }

    // 1. Verificar permissão do usuário (ADMIN ou LEAD do cliente)
    const isLead = await userIsLeadForClient(session.user.id, clientId);

    // 2. Buscar configurações do cliente
    const config = await prisma.clientConfiguration.findUnique({
      where: { clientId },
    });

    if (!config || !config.autoCaptureSefaz) {
      return NextResponse.json({
        status: "pending",
        message: "Captura não configurada.",
        canSync: isLead,
      });
    }

    // 3. Verificar validade do certificado
    const cert = await prisma.digitalCertificate.findUnique({
      where: { clientId },
    });

    if (!cert) {
      return NextResponse.json({
        status: "error",
        message: "Certificado A1 Ausente",
        canSync: isLead,
      });
    }

    if (cert.expiryDate < new Date()) {
      return NextResponse.json({
        status: "error",
        message: "Certificado A1 Expirado",
        canSync: isLead,
        expiryDate: cert.expiryDate,
      });
    }

    const isBlocked = config.sefazBlockedUntil && config.sefazBlockedUntil > new Date();

    return NextResponse.json({
      status: isBlocked ? "blocked" : "connected",
      message: isBlocked 
        ? `Bloqueado até ${config.sefazBlockedUntil!.toLocaleTimeString()}` 
        : "Operante e Conectado",
      canSync: isLead && !isBlocked,
      validUntil: cert.expiryDate,
      lastCaptureAt: config.lastCaptureAt,
      sefazBlockedUntil: config.sefazBlockedUntil,
      sefazBlockReason: config.sefazBlockReason,
    });
  } catch (error: any) {
    console.error("[SefazStatusError]", error);
    return NextResponse.json(
      { status: "error", message: "Erro ao consultar status." },
      { status: 500 }
    );
  }
});
