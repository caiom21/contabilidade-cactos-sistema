import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { downloadDocument } from "@/lib/storage";
import JSZip from "jszip";

/**
 * POST /api/documents/batch-download
 * Generates a ZIP file containing the requested documents.
 */
export const POST = withAuth("DOWNLOAD", "DOCUMENT", async (req: NextRequest) => {
  try {
    const { ids } = await req.json();
    const MAX_BATCH_SIZE = 50;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "IDs inválidos" }, { status: 400 });
    }

    if (ids.length > MAX_BATCH_SIZE) {
      return NextResponse.json({ error: `Limite de ${MAX_BATCH_SIZE} documentos por lote excedido.` }, { status: 400 });
    }

    // Fetch document info
    const documents = await prisma.document.findMany({
      where: { id: { in: ids } },
      select: { id: true, fileName: true, storagePath: true },
    });

    if (documents.length === 0) {
      return NextResponse.json({ error: "Nenhum documento encontrado" }, { status: 404 });
    }

    const zip = new JSZip();

    // Download each file and add to ZIP
    const downloadPromises = documents.map(async (doc) => {
      try {
        const buffer = await downloadDocument(doc.storagePath);
        // Ensure unique filename in ZIP if needed, but here we use original
        zip.file(doc.fileName, buffer);
      } catch (err) {
        console.error(`Failed to download ${doc.fileName}:`, err);
        // We continue with other files
      }
    });

    await Promise.all(downloadPromises);

    const zipBuffer = await zip.generateAsync({ type: "uint8array" });

    return new NextResponse(zipBuffer as any, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="cactos_documentos_${new Date().getTime()}.zip"`,
      },
    });
  } catch (error) {
    console.error("[POST /api/documents/batch-download]", error);
    return NextResponse.json({ error: "Erro ao gerar arquivo ZIP" }, { status: 500 });
  }
});
