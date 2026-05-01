import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const { documentId } = body;

    if (!documentId) {
      return NextResponse.json(
        { error: "documentId é obrigatório" },
        { status: 400 }
      );
    }

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: { client: true },
    });

    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }

    // In a real scenario, this would generate a PDF containing the calculation memory
    // and the specific legal base (`decretoAplicado`). For now we return the JSON payload.
    const reportData = {
      empresa: doc.client.nomeRazaoSocial,
      documentoAcesso: doc.accessKey || doc.nfeAccessKey,
      dataAuditoria: doc.auditedAt,
      decretoAplicado: doc.decretoAplicado,
      icmsCobrado: Number(doc.calculatedIcms) / 100,
      divergencia: Number(doc.divergenceValue) / 100,
      teseRecuperacao: doc.recoveryOpportunity,
    };

    return NextResponse.json({
      success: true,
      message: "Tese exportada com sucesso.",
      reportData,
    });
  } catch (error: any) {
    console.error("[AuditReportError]", error);
    return NextResponse.json(
      { error: "Erro ao gerar exportação de tese." },
      { status: 500 }
    );
  }
}
