export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog as logAudit } from "@/lib/db/audit";
import { UpdateDocumentSchema } from "@/lib/validators/document.schema";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";
import type { DocumentStatus, DocumentType } from "@prisma/client";
import { detectDuplicate } from "@/lib/documents/duplicate-check";
import { buildDocumentWhere } from "@/lib/documents/build-document-where";
import { syncDocumentCalculation } from "@/lib/calculations/sync";
import { xmlParser } from "@/lib/services/xml-parser";
import { downloadDocument } from "@/lib/storage";
import { parseNFSeText } from "@/lib/parser/nfse-text-parser";
import { parseNFeXML } from "@/xml-parser/parseNFeXML";
import { runCactosAudit } from "@/audit/run-cactos-audit";

// GET /api/documents
export const GET = withAuth("READ", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const url = new URL(req.url);
    const search = url.searchParams.get("search") ?? "";
    const clientId = url.searchParams.get("clientId");
    const categoryId = url.searchParams.get("categoryId");
    const documentTypeValue = url.searchParams.get("documentType");
    const statusValue = url.searchParams.get("status");
    const documentTypes: DocumentType[] = ["FGTS", "NF", "ICMS", "CERT", "OUTROS"];
    const documentStatuses: DocumentStatus[] = [
      "PENDENTE",
      "PROCESSANDO",
      "CONCLUIDO",
      "VENCIDO",
      "SCANNING",
      "VIRUS_DETECTED",
      "METADATA_MISMATCH",
    ];
    if (
      (documentTypeValue && !documentTypes.includes(documentTypeValue as DocumentType)) ||
      (statusValue && !documentStatuses.includes(statusValue as DocumentStatus))
    ) {
      return NextResponse.json({ error: "Tipo ou status de documento inválido" }, { status: 400 });
    }
    const documentType = documentTypeValue as DocumentType | null;
    const status = statusValue as DocumentStatus | null;
    const archived = url.searchParams.get("archived") === "true";
    const portfolioId = url.searchParams.get("portfolioId");
    const dueDateFromValue = url.searchParams.get("dueDateFrom");
    const dueDateToValue = url.searchParams.get("dueDateTo");
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10))
    );

    const parseDate = (value: string | null) => {
      if (!value) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
      const date = new Date(`${value}T00:00:00.000Z`);
      return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
        ? undefined
        : date;
    };
    const dueDateFrom = parseDate(dueDateFromValue);
    const dueDateTo = parseDate(dueDateToValue);
    if (dueDateFrom === undefined || dueDateTo === undefined) {
      return NextResponse.json({ error: "Intervalo de vencimento inválido" }, { status: 400 });
    }
    if (dueDateFrom && dueDateTo && dueDateFrom > dueDateTo) {
      return NextResponse.json({ error: "A data inicial deve ser anterior à data final" }, { status: 400 });
    }

    // v5.0 — Filtrar apenas clientes acessíveis pelo usuário (isolamento multitenant)
    const accessibleClientIds = await getAccessibleClientIds(session.user.id);

    const where = buildDocumentWhere({
      accessibleClientIds,
      clientId,
      archived,
      search,
      categoryId,
      documentType,
      status,
      portfolioId,
      dueDateFrom,
      dueDateTo,
    });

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

      // v6.0 — Segurança e Conformidade Fiscal para XML/Texto
      let accessKey = null;
      const isXml = body.fileName.toLowerCase().endsWith(".xml");
      const isTxt = body.fileName.toLowerCase().endsWith(".txt");
      
      if (isXml || isTxt) {
        try {
          // 1. Baixar arquivo da quarentena para inspeção e extração
          const fileBuffer = await downloadDocument(body.storagePath, "quarantine");
          const fileContent = fileBuffer.toString("utf-8");
          
          let parsedData = null;
          if (fileContent.includes("ChavedeAcessodaNFS-e")) {
            parsedData = parseNFSeText(fileContent);
          } else if (isXml) {
            parsedData = xmlParser.parse(fileContent);
          }

          if (parsedData) {
            accessKey = parsedData.accessKey;

            // v11.0 — Using specialized parseNFeXML for better metadata mapping
            if (isXml) {
              // We'll call the persistent version later after doc creation
              // But we can still pre-validate here if needed
            } else {
              // Legacy/NFSe mapping (Keep for now or consolidate later)
              body.extraMetadata = {
                ...body.extraMetadata,
                type: parsedData.type,
                nNF: parsedData.docNumber || "",
                ncm: "00000000",
                totalBaseCalculoIcms: (Number(parsedData.financials.bcIcms) / 100).toFixed(2),
                totalIcms: (Number(parsedData.financials.vIss) / 100).toFixed(2),
                emitente: parsedData.emitente,
                destinatario: parsedData.destinatario,
                financeiro: {
                  valorTotal: parsedData.financials.totalValue.toString(),
                  valorIcms: (parsedData.type === "NFSe" ? parsedData.financials.vIss : parsedData.financials.vIcms).toString(),
                  vBc: parsedData.financials.bcIcms.toString(),
                },
                itens: parsedData.items.map(item => ({
                  ...item,
                  vProd: item.vProd.toString(),
                  vBc: item.vProd.toString()
                }))
              };
            }

            // 2. Fiscal Lock: Validar CNPJ (Multitenancy Check)
            const targetClient = await prisma.client.findUnique({
              where: { id: body.clientId },
              select: { cnpj: true }
            });
            
            if (targetClient) {
              const clientCnpjClean = targetClient.cnpj.replace(/\D/g, "");
              const emitCnpjClean = parsedData.emitente.cnpj.replace(/\D/g, "");
              const destCnpjClean = parsedData.destinatario.cnpj.replace(/\D/g, "");
              
              if (emitCnpjClean !== clientCnpjClean && destCnpjClean !== clientCnpjClean) {
                return NextResponse.json({ 
                  error: "Conformidade Fiscal: CNPJ do documento não coincide com o cliente selecionado.",
                  details: { expected: targetClient.cnpj, received: { emitente: parsedData.emitente.cnpj, destinatario: parsedData.destinatario.cnpj } }
                }, { status: 403 });
              }
            }

            // 3. Anti-Duplicidade por AccessKey (Chave de Acesso Única)
            const existingByKeys = await prisma.document.findUnique({
              where: { accessKey: parsedData.accessKey }
            });
            
            if (existingByKeys) {
               return NextResponse.json({ 
                error: "Documento duplicado (Fiscal)",
                message: `Esta nota fiscal já foi processada anteriormente (ID: ${existingByKeys.id}).`
              }, { status: 409 });
            }
          }
        } catch (xmlErr: any) {
          console.error("Document Compliance Check Error:", xmlErr);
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

      // v11.0 — Automated Fiscal Audit & Metadata Parsing for XML
      if (body.mimeType === "text/xml" || body.mimeType === "application/xml" || doc.fileName.toLowerCase().endsWith(".xml")) {
        try {
          // 1. Download file content
          const fileBuffer = await downloadDocument(doc.storagePath);
          const xmlContent = fileBuffer.toString("utf-8");

          // 2. Parse and update metadata (Correct Schema)
          await parseNFeXML(xmlContent, doc.id, body.clientId);

          // 3. Run proprietary Audit Engine
          await runCactosAudit(doc.id, body.clientId);

          // Refetch to return the fully updated document
          const updatedDoc = await prisma.document.findUnique({
            where: { id: doc.id },
            include: {
              client: { select: { id: true, nomeRazaoSocial: true } },
              category: { select: { id: true, code: true, name: true } },
            },
          });
          return NextResponse.json(updatedDoc || doc, { status: 201 });
        } catch (auditError) {
          console.error("Auto-audit error:", auditError);
          // Return the created document even if audit fails (can be audited manually later)
        }
      }
      
      return NextResponse.json(doc, { status: 201 });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);
