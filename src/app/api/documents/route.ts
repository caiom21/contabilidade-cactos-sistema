export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { logAudit } from "@/lib/audit";
import { UpdateDocumentSchema } from "@/lib/validators/document.schema";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";
import { detectDuplicate } from "@/lib/documents/duplicate-check";

// GET /api/documents
export const GET = withAuth("READ", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const url = new URL(req.url);
    const search = url.searchParams.get("search") ?? "";
    const clientId = url.searchParams.get("clientId");
    const categoryId = url.searchParams.get("categoryId");
    const documentType = url.searchParams.get("documentType") as
      | "FGTS" | "NF" | "ICMS" | "CERT" | "OUTROS" | null;
    const status = url.searchParams.get("status") as
      | "PENDENTE" | "PROCESSANDO" | "CONCLUIDO" | "VENCIDO" | null;
    const archived = url.searchParams.get("archived") === "true";
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10))
    );

    // v5.0 — Filtrar apenas clientes acessíveis pelo usuário (isolamento multitenant)
    const accessibleClientIds = await getAccessibleClientIds(session.user.id);

    const where = {
      // Isolamento: apenas clientes que o usuário pode ver
      clientId: clientId
        ? (accessibleClientIds.includes(clientId) ? clientId : "DENIED")
        : { in: accessibleClientIds },
      archived,
      ...(search && {
        OR: [
          { fileName: { contains: search, mode: "insensitive" as const } },
          {
            client: {
              nomeRazaoSocial: { contains: search, mode: "insensitive" as const },
            },
          },
        ],
      }),
      ...(categoryId && { categoryId }),
      ...(documentType && { documentType }),
      ...(status && { status }),
    };

    const { prisma } = await import("@/lib/db");
    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } },
          uploadedBy: { select: { id: true, name: true } },
          category: { select: { id: true, code: true, name: true, level: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.document.count({ where }),
    ]);

    return NextResponse.json({
      data: documents,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/documents
export const POST = withAuth(
  "CREATE",
  "DOCUMENT",
  async (req, _ctx, session) => {
    try {
      const body = await req.json();
      const { prisma } = await import("@/lib/db");

      // v5.0 — Verificar acesso ao cliente
      const canAccess = await userCanAccessClient(session.user.id, body.clientId);
      if (!canAccess) {
        return NextResponse.json({ error: "Acesso negado a este cliente" }, { status: 403 });
      }

      // v5.0 — Anti-duplicidade
      if (body.categoryId && body.competencia) {
        const { isDuplicate, existingDocId } = await detectDuplicate(
          body.clientId,
          body.categoryId,
          body.competencia ? new Date(body.competencia) : null,
          body.versionNumber || 1
        );
        if (isDuplicate) {
          return NextResponse.json(
            {
              error: "Documento duplicado detectado",
              existingDocId,
              message: "Já existe um documento com esta combinação de cliente, categoria, competência e versão.",
            },
            { status: 409 }
          );
        }
      }

      // Handle versioning if versionOf is provided
      let versionNumber = 1;
      if (body.versionOf) {
        const lastDoc = await prisma.document.findFirst({
          where: {
            OR: [
              { id: body.versionOf },
              { versionOf: body.versionOf }
            ]
          },
          orderBy: { versionNumber: "desc" }
        });
        versionNumber = (lastDoc?.versionNumber || 0) + 1;
      }

      const doc = await prisma.document.create({
        data: {
          fileName: body.fileName,
          fileSize: body.fileSize,
          mimeType: body.mimeType,
          storagePath: body.storagePath,
          documentType: body.documentType || "OUTROS",
          status: body.status || "PENDENTE",
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
          competencia: body.competencia ? new Date(body.competencia) : null,
          tags: body.tags ?? [],
          clientId: body.clientId,
          uploadedById: session.user.id,
          versionOf: body.versionOf || null,
          versionNumber: versionNumber,
          // v5.0 fields
          categoryId: body.categoryId || null,
          extraMetadata: body.extraMetadata || {},
        },
        include: {
          client: { select: { id: true, nomeRazaoSocial: true } },
          category: { select: { id: true, code: true, name: true } },
        },
      });

      await logAudit({
        userId: session.user.id,
        action: "CREATE",
        resource: "DOCUMENT",
        details: {
          id: doc.id,
          fileName: doc.fileName,
          status: doc.status,
          version: doc.versionNumber,
          categoryId: doc.categoryId,
        },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json(doc, { status: 201 });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);
