import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { NfseCaptureService } from "@/nfse/NfseCaptureService";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { createAuditLog as logAudit } from "@/lib/db/audit";

/**
 * @since v12.0 — API Route for NFSe National Capture
 * Triggers automated document pulling from adn.nfse.gov.br using mTLS.
 */
export const POST = withAuth("UPDATE", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const { clientId } = body;

    if (!clientId) {
      return NextResponse.json(
        { error: "clientId é obrigatório" },
        { status: 400 }
      );
    }

    // 1. RBAC Check
    const hasAccess = await userCanAccessClient(session.user.id, clientId);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "Você não tem permissão para acessar este cliente." },
        { status: 403 }
      );
    }

    // 2. Execution
    const nfseService = new NfseCaptureService();
    const result = await nfseService.captureForClient(clientId);

    // 3. Audit Log
    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      resource: "NFSE_NATIONAL_CAPTURE",
      details: {
        clientId,
        ...result
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({
      success: true,
      message: "Captura NFS-e Nacional concluída com sucesso.",
      ...result,
    });

  } catch (error: any) {
    console.error("[NfseCaptureError]", error);
    
    const message = error.message?.includes("expirado") 
      ? "Certificado A1 expirado ou inválido."
      : "Erro ao comunicar com o Ambiente Nacional NFS-e.";

    return NextResponse.json(
      { error: message, details: error.message },
      { status: 500 }
    );
  }
});
