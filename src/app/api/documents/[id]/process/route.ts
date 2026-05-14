export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { moveFromQuarantine, downloadDocument } from "@/lib/storage";
import { xmlParser } from "@/lib/services/xml-parser";
import { createAuditLog } from "@/lib/db/audit";
import { checkDocumentPermission } from "@/lib/rbac/access-control";

/**
 * POST /api/documents/[id]/process
 * Trigger the scanning and migration of a document from quarantine to permanent storage.
 */
export const POST = withAuth("UPDATE", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;

    // 1. Validação de UUID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id as string);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido" }, { status: 400 });
    }

    // 2. Verificar permissão
    const canUpload = await checkDocumentPermission(session.user.id, id as string, "UPLOAD");
    if (!canUpload) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    // 3. Buscar documento
    const doc = await prisma.document.findUnique({
      where: { id: id as string },
      include: { client: true }
    });

    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }

    if (doc.status !== "SCANNING") {
      return NextResponse.json({ error: "Documento não está em fase de escaneamento" }, { status: 400 });
    }

    const currentStoragePath = doc.storagePath;
    let extraMetadata = (doc.extraMetadata as any) || {};
    let accessKey = doc.accessKey;

    // 4. Download e Scan (Parsing Inteligente se for XML)
    if (doc.mimeType.includes("xml") || doc.fileName.toLowerCase().endsWith(".xml")) {
      try {
        const buffer = await downloadDocument(currentStoragePath, "quarantine");
        const content = buffer.toString("utf-8");
        
        // Use the consolidated bridge function
        const { parseNFeXML } = await import("@/xml-parser/parseNFeXML");
        await parseNFeXML(content, doc.id, doc.clientId);

        // Fetch the updated document to get the metadata for audit
        const updatedDoc = await prisma.document.findUnique({
          where: { id: doc.id }
        });
        
        if (updatedDoc) {
          extraMetadata = updatedDoc.extraMetadata;
          accessKey = updatedDoc.accessKey;
        }

        // ── v3.5 Fiscal Dispatcher: Asynchronous Enqueue ───────────────────
        const { enqueueFiscalDispatch } = await import("@/lib/queue/boss");
        await enqueueFiscalDispatch({ 
          documentId: doc.id, 
          clientId: doc.clientId, 
          priority: 'HIGH' 
        });

      } catch (parseError: any) {
        console.error("Scan error: XML processing failed.", parseError);
        return NextResponse.json({
          error: "Falha no processamento fiscal do documento",
          details: parseError.message
        }, { status: 500 });
      }
    }

    // 5. Determinar novo caminho (ex: [client_id]/[filename])
    const newPath = `${doc.clientId}/${Date.now()}-${doc.fileName}`;

    // 6. Mover arquivo no Storage
    await moveFromQuarantine(currentStoragePath, newPath);

    // 7. Atualizar Banco de Dados
    const updated = await prisma.document.update({
      where: { id: id as string },
      data: {
        status: "PENDENTE",
        auditStatus: "processando", // Indica que está na fila
        storagePath: newPath,
        accessKey,
        extraMetadata,
        updatedAt: new Date()
      }
    });

    // 7. Audit Log
    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      resource: "DOCUMENT",
      details: {
        event: "SCAN_ENQUEUED",
        documentId: id,
        from: doc.storagePath,
        to: newPath
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({
      message: "Documento enviado para processamento automático",
      document: updated,
      status: "ENQUEUED"
    });

  } catch (error: any) {
    console.error("Error in document processing:", error);
    return NextResponse.json({
      error: "Falha ao processar documento",
      details: error.message
    }, { status: 500 });
  }
});
