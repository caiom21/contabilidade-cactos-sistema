import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runCactosAudit } from "@/audit/run-cactos-audit";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const { documentIds, clientId } = body;

    if (!clientId || !Array.isArray(documentIds) || documentIds.length === 0) {
      return NextResponse.json(
        { error: "clientId e documentIds são obrigatórios" },
        { status: 400 }
      );
    }

    const results = [];
    for (const docId of documentIds) {
      try {
        const result = await runCactosAudit(docId, clientId);
        results.push(result);
      } catch (err: any) {
        console.error(`Falha ao auditar documento ${docId}:`, err);
        results.push({ documentId: docId, error: err.message });
      }
    }

    return NextResponse.json({
      success: true,
      message: `${results.length} documentos auditados pelo motor.`,
      results,
    });
  } catch (error: any) {
    console.error("[AuditProcessError]", error);
    return NextResponse.json(
      { error: "Erro interno no motor de auditoria." },
      { status: 500 }
    );
  }
}
