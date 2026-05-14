import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SefazCaptureService } from "@/sefaz/SefazCaptureService";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { createAuditLog as logAudit } from "@/lib/db/audit";

export const POST = withAuth("UPDATE", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const { clientId, targetDate } = body;

    if (!clientId) {
      return NextResponse.json(
        { error: "clientId é obrigatório" },
        { status: 400 }
      );
    }

    // 1. RBAC Adicional: Verificar se o usuário tem acesso ao cliente específico
    const hasAccess = await userCanAccessClient(session.user.id, clientId);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "Você não tem permissão para acessar este cliente." },
        { status: 403 }
      );
    }

    // 2. Config: Verificar se captura SEFAZ está ativa
    const config = await prisma.clientConfiguration.findUnique({
      where: { clientId },
    });

    if (!config || !config.autoCaptureSefaz) {
      return NextResponse.json(
        { error: "Cliente não possui captura automática configurada." },
        { status: 400 }
      );
    }

    // 3. Execution: Sincronização real usando o serviço legado/robusto
    const sefazService = new SefazCaptureService();
    const result = await sefazService.captureForClient(clientId);

    // 4. Audit (withAuth already logs a base READ/UPDATE, but we log specific details)
    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      resource: "SEFAZ_CAPTURE",
      details: {
        targetDate,
        ...result
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({
      success: true,
      message: "Sincronização SEFAZ concluída.",
      ...result,
      targetDate,
    });
  } catch (error: any) {
    console.error("[SefazSyncError]", error);
    
    // Debug: Write error to a file for investigation
    try {
      const fs = require('node:fs');
      fs.appendFileSync('sync-error.log', `\n[${new Date().toISOString()}] ${error.stack}\n`);
    } catch (e) {}

    const errorMessage = error.message || "";
    let message = "Erro ao comunicar com o SEFAZ. Verifique o certificado e a disponibilidade do serviço.";

    if (errorMessage.includes("expirado")) {
      message = "Certificado A1 expirado. Atualize o certificado para continuar.";
    } else if (errorMessage.includes("bloqueada") || errorMessage.includes("Consumo Indevido")) {
      message = errorMessage; // Pass through the detailed block message
    }

    return NextResponse.json(
      { error: message, details: error.message, stack: error.stack },
      { status: 500 }
    );
  }
});
