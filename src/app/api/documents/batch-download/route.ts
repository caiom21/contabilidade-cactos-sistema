import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { downloadDocument } from "@/lib/storage";
import { checkDocumentPermission } from "@/lib/rbac/access-control";
import JSZip from "jszip";

/**
 * POST /api/documents/batch-download
 * Generates a ZIP file containing the requested documents.
 */
export const POST = withAuth(
  "DOWNLOAD",
  "DOCUMENT",
  async (req: NextRequest, _ctx, session) => {
    try {
      const payload = await req.json();
      const requestedIds: unknown = payload?.ids;
      const MAX_BATCH_SIZE = 50;

      if (
        !Array.isArray(requestedIds) ||
        requestedIds.length === 0 ||
        !requestedIds.every((id): id is string => typeof id === "string")
      ) {
        return NextResponse.json({ error: "IDs inválidos" }, { status: 400 });
      }

      const ids = [...new Set(requestedIds)];
      if (ids.length > MAX_BATCH_SIZE) {
        return NextResponse.json(
          {
            error: `Limite de ${MAX_BATCH_SIZE} documentos por lote excedido.`,
          },
          { status: 400 }
        );
      }
      if (
        !ids.every((id) =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            id
          )
        )
      ) {
        return NextResponse.json(
          { error: "Identificador de documento inválido" },
          { status: 400 }
        );
      }

      // Fetch document info
      const documents = await prisma.document.findMany({
        where: { id: { in: ids } },
        select: { id: true, fileName: true, storagePath: true, status: true },
      });

      if (documents.length !== ids.length) {
        return NextResponse.json(
          { error: "Nenhum documento encontrado" },
          { status: 404 }
        );
      }
      const permissions = await Promise.all(
        documents.map((doc) =>
          checkDocumentPermission(session.user.id, doc.id, "DOWNLOAD")
        )
      );
      if (permissions.some((allowed) => !allowed)) {
        return NextResponse.json(
          { error: "Acesso negado a um ou mais documentos" },
          { status: 403 }
        );
      }

      if (
        documents.some(
          (doc) => doc.status === "SCANNING" || doc.status === "VIRUS_DETECTED"
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Um ou mais arquivos ainda não foram liberados pela verificação.",
          },
          { status: 409 }
        );
      }

      const zip = new JSZip();

      // Download each file and add to ZIP
      const usedNames = new Set<string>();
      const downloadPromises = documents.map(async (doc) => {
        const buffer = await downloadDocument(doc.storagePath);
        zip.file(getUniqueZipName(doc.fileName, doc.id, usedNames), buffer);
      });

      await Promise.all(downloadPromises);

      const zipBuffer = await zip.generateAsync({ type: "uint8array" });

      return new NextResponse(Buffer.from(zipBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="renova_documentos_${new Date().getTime()}.zip"`,
        },
      });
    } catch (error) {
      console.error("[POST /api/documents/batch-download]", error);
      return NextResponse.json(
        { error: "Erro ao gerar arquivo ZIP" },
        { status: 500 }
      );
    }
  }
);

function getUniqueZipName(
  fileName: string,
  documentId: string,
  usedNames: Set<string>
) {
  if (!usedNames.has(fileName)) {
    usedNames.add(fileName);
    return fileName;
  }

  const extensionIndex = fileName.lastIndexOf(".");
  const baseName =
    extensionIndex > 0 ? fileName.slice(0, extensionIndex) : fileName;
  const extension = extensionIndex > 0 ? fileName.slice(extensionIndex) : "";
  const documentPrefix = documentId.slice(0, 8);
  let candidate = `${baseName} (${documentPrefix})${extension}`;
  let suffix = 2;
  while (usedNames.has(candidate)) {
    candidate = `${baseName} (${documentPrefix}-${suffix})${extension}`;
    suffix += 1;
  }
  usedNames.add(candidate);
  return candidate;
}
