export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog as logAudit } from "@/lib/db/audit";
import { UpdateDocumentSchema } from "@/lib/validators/document.schema";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";
import { detectDuplicate } from "@/lib/documents/duplicate-check";
import { syncDocumentCalculation } from "@/lib/calculations/sync";
import { xmlParser } from "@/lib/services/xml-parser";
import { downloadDocument } from "@/lib/storage";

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

      // v6.0 — Segurança e Conformidade Fiscal para XML
      let accessKey = null;
      if (body.fileName.toLowerCase().endsWith(".xml")) {
        try {
          // 1. Baixar XML da quarentena para inspeção e extração
          const xmlBuffer = await downloadDocument(body.storagePath, "quarantine");
          const xmlContent = xmlBuffer.toString("utf-8");
          const xmlData = xmlParser.parse(xmlContent);
          accessKey = xmlData.accessKey;

          // Preparar metadados para persistência (Converte BigInt para String para o JSON)
          body.extraMetadata = {
            ...body.extraMetadata,
            type: xmlData.type,
            nNF: xmlData.rawJson?.nfeProc?.NFe?.infNFe?.ide?.nNF || "",
            emitente: xmlData.emitente,
            destinatario: xmlData.destinatario,
            financeiro: {
              valorTotal: xmlData.financials.totalValue.toString(),
              valorIcms: xmlData.financials.vIcms.toString(),
              vBc: xmlData.financials.bcIcms.toString(),
            },
            itens: xmlData.items.map(item => ({
              ...item,
              vProd: item.vProd.toString(),
              vBc: item.vBc?.toString() || "0"
            }))
          };

          // 2. Fiscal Lock: Validar CNPJ (Multitenancy Check)
          const targetClient = await prisma.client.findUnique({
            where: { id: body.clientId },
            select: { cnpj: true }
          });
          
          if (targetClient) {
            const clientCnpjClean = targetClient.cnpj.replace(/\D/g, "");
            const emitCnpjClean = xmlData.emitente.cnpj.replace(/\D/g, "");
            const destCnpjClean = xmlData.destinatario.cnpj.replace(/\D/g, "");
            
            if (emitCnpjClean !== clientCnpjClean && destCnpjClean !== clientCnpjClean) {
              return NextResponse.json({ 
                error: "Conformidade Fiscal: CNPJ do XML não coincide com o cliente selecionado.",
                details: { expected: targetClient.cnpj, received: { emitente: xmlData.emitente.cnpj, destinatario: xmlData.destinatario.cnpj } }
              }, { status: 403 });
            }
          }

          // 3. Anti-Duplicidade por AccessKey (Chave de Acesso Única)
          const existingByKeys = await prisma.document.findUnique({
            where: { accessKey: xmlData.accessKey }
          });
          
          if (existingByKeys) {
             return NextResponse.json({ 
              error: "Documento duplicado (Fiscal)",
              message: `Esta nota fiscal já foi processada anteriormente (ID: ${existingByKeys.id}).`
            }, { status: 409 });
          }
        } catch (xmlErr: any) {
          console.error("XML Compliance Check Error:", xmlErr);
        }
      }

      // Handle versioning if versionOf is provided
      let versionNumber = body.versionNumber || 1;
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
          // v6.0 fields
          accessKey: accessKey,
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

      // v5.0 — Sincronização automática para XML (Inteligência Contábil)
      if (body.mimeType === "text/xml" || body.mimeType === "application/xml" || doc.fileName.toLowerCase().endsWith(".xml")) {
        try {
          await syncDocumentCalculation(doc.id, session.user.id);
          // Refetch para incluir calculationId e novos metadados na resposta
          const updatedDoc = await prisma.document.findUnique({
            where: { id: doc.id },
            include: {
              client: { select: { id: true, nomeRazaoSocial: true } },
              category: { select: { id: true, code: true, name: true } },
            },
          });
          return NextResponse.json(updatedDoc || doc, { status: 201 });
        } catch (syncError) {
          console.error("Auto-sync error:", syncError);
          // Não falhamos o upload se o sync falhar, mas o doc original é retornado
        }
      }
      
      return NextResponse.json(doc, { status: 201 });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);
