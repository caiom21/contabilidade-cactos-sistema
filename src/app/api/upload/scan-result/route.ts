import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { createAuditLog as logAudit } from "@/lib/db/audit";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const secret = process.env.INTERNAL_SECRET;

    if (!secret || authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileId, status, details } = await req.json();

    const document = await prisma.document.findUnique({
      where: { id: fileId },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (status === "clean") {
      const date = new Date();
      const year = date.getFullYear().toString();
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const extension = document.fileName.split(".").pop();
      const newPath = `${document.clientId}/${year}/${month}/${document.id}.${extension}`;

      // Move from quarantine to documents
      // 1. Copy from quarantine bucket to documents bucket
      const { data: copyData, error: copyError } = await supabaseAdmin.storage
        .from("quarantine")
        .copy(document.storagePath, newPath, { destinationBucket: "documents" } as any);

      // Note: Supabase's standard JS client 'copy' method signature might vary if it doesn't support cross-bucket directly in SDK.
      // If cross-bucket copy is not supported via 'copy', we download and upload.
      
      if (copyError) {
        // Alternative: Download and Upload if cross-bucket copy fails
        const { data: fileData, error: downloadError } = await supabaseAdmin.storage
          .from("quarantine")
          .download(document.storagePath);

        if (downloadError || !fileData) {
          throw new Error(`Download error: ${downloadError?.message}`);
        }

        const { error: uploadError } = await supabaseAdmin.storage
          .from("documents")
          .upload(newPath, fileData, {
            contentType: document.mimeType,
            upsert: true
          });

        if (uploadError) throw uploadError;
      }

      // Delete from quarantine
      await supabaseAdmin.storage.from("quarantine").remove([document.storagePath]);

      // Update Database - v6.0 Conformity (status: PENDENTE)
      await prisma.document.update({
        where: { id: fileId },
        data: {
          status: "PENDENTE",
          storagePath: newPath,
        },
      });

      const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000001";

      await logAudit({
        userId: SYSTEM_USER_ID,
        action: "SYSTEM_UPDATE",
        resource: `DOCUMENT:${fileId}`,
        details: { event: "SCAN_COMPLETED", status: "clean", movedTo: newPath },
      });

      // v6.0 — Automation Layer Extraction
      if (document.mimeType === "text/xml" || document.mimeType === "application/xml" || document.fileName.endsWith(".xml")) {
        try {
          const { xmlParser } = await import("@/lib/services/xml-parser");
          
          // 4. Download file to process
          const { data: xmlData, error: xmlError } = await supabaseAdmin.storage
            .from("documents")
            .download(newPath);

          if (xmlData) {
            const xmlText = await xmlData.text();
            const extracted = xmlParser.parse(xmlText);

            // 5. Update Access Key and check duplicates
            if (extracted.accessKey) {
              const existingNfe = await prisma.document.findUnique({
                where: { nfeAccessKey: extracted.accessKey }
              });

              if (existingNfe) {
                 await logAudit({
                  userId: SYSTEM_USER_ID,
                  action: "DUPLICATE_REJECTED",
                  resource: `DOCUMENT:${fileId}`,
                  details: { event: "NFE_DUPLICATE", nfe_access_key: extracted.accessKey, original_doc_id: existingNfe.id },
                });
              } else {
                const docWithClient = await prisma.document.findUnique({
                  where: { id: fileId },
                  include: { client: true }
                });

                // v6.0 §2.2 - Build standardized extra_metadata
                const extraMetadata = {
                  emitente_cnpj: extracted.emitente.cnpj,
                  destinatario_cnpj: extracted.destinatario.cnpj,
                  nfe_access_key: extracted.accessKey,
                  emissao_at: extracted.dhEmi,
                  valor_total_centavos: extracted.financials.totalValue,
                  icms_origem_centavos: extracted.financials.vIcms,
                  ipi_centavos: extracted.financials.vIpi,
                  cfops_detectados: extracted.items.map((i: any) => i.cfop).filter(Boolean),
                  ncms_detectados: extracted.items.map((i: any) => i.ncm).filter(Boolean),
                  uf_emitente: extracted.emitente.uf,
                  uf_destinatario: extracted.destinatario.uf,
                  parser_version: "6.0.0",
                  parsed_at: new Date().toISOString(),
                  parse_status: "ok"
                };

                // Update document with v6 fields
                await prisma.document.update({
                  where: { id: fileId },
                  data: { 
                    nfeAccessKey: extracted.accessKey,
                    parseStatus: "ok",
                    extraMetadata: extraMetadata as any
                  }
                });

                // 6. Validate CNPJ and Create Auto-Draft
                const clientCnpj = docWithClient?.client.cnpj.replace(/\D/g, "");
                const xmlDestCnpj = extracted.destinatario.cnpj?.replace(/\D/g, "");

                if (clientCnpj !== xmlDestCnpj && xmlDestCnpj) {
                  await prisma.document.update({
                    where: { id: fileId },
                    data: { status: "METADATA_MISMATCH", parseStatus: "unauthorized_cnpj" }
                  });

                  await logAudit({
                    userId: SYSTEM_USER_ID,
                    action: "SECURITY_EVENT",
                    resource: `DOCUMENT:${fileId}`,
                    details: { event: "CNPJ_TENANT_VIOLATION", expected: clientCnpj, found: xmlDestCnpj },
                  });
                  return;
                }

                // Auto-Draft Interestadual (§3.1)
                const isInterestadual = extraMetadata.uf_emitente !== extraMetadata.uf_destinatario && 
                                      extraMetadata.cfops_detectados.some((c: string) => /^[12]/.test(c));

                if (isInterestadual) {
                  const taxRule = await prisma.taxRuleVersion.findFirst({
                    orderBy: { createdAt: "desc" }
                  } as any) || await prisma.taxRuleVersion.findFirst();

                  if (taxRule) {
                    await prisma.calculationSheet.create({
                      data: {
                        clientId: document.clientId,
                        competencia: document.competencia || new Date(),
                        taxRuleVersionId: taxRule.id,
                        baseValue: extracted.financials.totalValue,
                        calculatedTax: 0n,
                        appliedFormula: { source: "XML_AUTOMATION", type: extracted.type, nfe_key: extracted.accessKey },
                        status: "DRAFT",
                        createdById: SYSTEM_USER_ID,
                        notes: `Auto-Draft v6.0: ${extracted.accessKey}`,
                      }
                    });

                    await logAudit({
                      userId: SYSTEM_USER_ID,
                      action: "SYSTEM_UPDATE",
                      resource: `DOCUMENT:${fileId}`,
                      details: { event: "XML_PARSE_COMPLETED", parse_status: "ok", draft_created: true },
                    });
                  }
                }
              }
            }
          }
        } catch (autoErr) {
          console.error("XML Automation Error:", autoErr);
          // Don't fail the scan webhook if automation fails
          await logAudit({
            userId: "SYSTEM_AUTOMATION",
            action: "ERROR",
            resource: `DOCUMENT:${fileId}`,
            details: { error: autoErr instanceof Error ? autoErr.message : "Unknown error" },
          });
        }
      }

    } else if (status === "infected") {
      // Delete infected file
      await supabaseAdmin.storage.from("quarantine").remove([document.storagePath]);

      // Update Database status
      await prisma.document.update({
        where: { id: fileId },
        data: {
          status: "VIRUS_DETECTED",
        },
      });

      await logAudit({
        userId: "SYSTEM_SCANNER",
        action: "DELETE",
        resource: `DOCUMENT:${fileId}`,
        details: { status: "infected", reason: details || "Virus detected" },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Scan result webhook error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
