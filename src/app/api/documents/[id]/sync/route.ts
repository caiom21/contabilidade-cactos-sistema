import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { syncDocumentCalculation } from "@/lib/calculations/sync";
import { createAuditLog as logAudit } from "@/lib/db/audit";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { prisma } from "@/lib/db";

// POST /api/documents/[id]/sync
export const POST = withAuth("UPDATE", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }
    
    // 1. Verificar se o documento existe e se o usuário tem acesso ao cliente
    const doc = await prisma.document.findUnique({
      where: { id },
      select: { clientId: true, fileName: true },
    });

    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }

    const canAccess = await userCanAccessClient(session.user.id, doc.clientId);
    if (!canAccess) {
      return NextResponse.json({ error: "Acesso negado ao cliente deste documento" }, { status: 403 });
    }

    // 2. Executar sincronização
    const calculation = await syncDocumentCalculation(id, session.user.id);

    // 3. Logar auditoria
    await logAudit({
      userId: session.user.id,
      action: "SYNC_CALCULATION",
      resource: "DOCUMENT",
      resourceId: id,
      details: {
        calculationId: calculation.id,
        fileName: doc.fileName,
        status: "SUCCESS",
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({
      message: "Sincronização concluída com sucesso",
      calculationId: calculation.id,
      status: "DRAFT",
    });
  } catch (error: any) {
    console.error("Sync Error:", error);
    return NextResponse.json(
      { error: error.message || "Erro interno ao processar sincronização" },
      { status: 500 }
    );
  }
});
