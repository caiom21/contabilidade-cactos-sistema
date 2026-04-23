import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { verifyAuditChain } from "@/lib/db/verify-integrity";
import { createAuditLog } from "@/lib/db/audit";

/**
 * GET /api/auditoria/verify-integrity
 * Endpoint para disparar a verificação de integridade criptográfica dos logs.
 */
export const GET = withAuth("READ", "AUDIT", async (req, _ctx, session) => {
  try {
    // Apenas ADMIN pode rodar a verificação de integridade global
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acesso negado. Apenas administradores podem verificar a integridade da auditoria." }, { status: 403 });
    }

    const report = await verifyAuditChain();

    // Logar que uma verificação de integridade foi realizada
    await createAuditLog({
      userId: session.user.id,
      action: "VERIFY_INTEGRITY",
      resource: "AUDIT_SYSTEM",
      details: { 
        isIntegrityValid: report.isIntegrityValid,
        totalLogsChecked: report.stats.total,
        invalidCount: report.stats.invalid
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(report);
  } catch (error: any) {
    console.error("[VERIFY_INTEGRITY_API_ERROR]", error);
    return NextResponse.json({ error: "Erro interno ao processar verificação de integridade" }, { status: 500 });
  }
});
