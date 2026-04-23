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

      // Update Database
      await prisma.document.update({
        where: { id: fileId },
        data: {
          status: "CONCLUIDO",
          storagePath: newPath,
        },
      });

      await logAudit({
        userId: "SYSTEM_SCANNER",
        action: "UPDATE",
        resource: `DOCUMENT:${fileId}`,
        details: { status: "clean", movedTo: newPath },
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
              const existingAccessKey = await prisma.document.findUnique({
                where: { accessKey: extracted.accessKey }
              });

              if (existingAccessKey) {
                 await logAudit({
                  userId: "SYSTEM_AUTOMATION",
                  action: "SKIP",
                  resource: `DOCUMENT:${fileId}`,
                  details: { reason: "Duplicate access_key", accessKey: extracted.accessKey },
                });
              } else {
                const docWithClient = await prisma.document.findUnique({
                  where: { id: fileId },
                  include: { client: true }
                });

                // Update document with access key
                await prisma.document.update({
                  where: { id: fileId },
                  data: { accessKey: extracted.accessKey }
                });

                // 6. Validate CNPJ and Create Auto-Draft
                const clientCnpj = docWithClient?.client.cnpj.replace(/\D/g, "");
                const xmlDestCnpj = extracted.destinatario.cnpj?.replace(/\D/g, "");

                if (clientCnpj !== xmlDestCnpj) {
                  // BLOQUEIO DE SEGURANÇA: CNPJ Divergente
                  await prisma.document.update({
                    where: { id: fileId },
                    data: { status: "METADATA_MISMATCH" }
                  });

                  await logAudit({
                    userId: "SYSTEM_AUTOMATION",
                    action: "SECURITY_BLOCK",
                    resource: `DOCUMENT:${fileId}`,
                    details: { 
                      error: "CNPJ_MISMATCH", 
                      expected: clientCnpj, 
                      found: xmlDestCnpj,
                      accessKey: extracted.accessKey
                    },
                  });
                  return; // Aborta criação de draft
                }

                // Se CNPJ OK, prossegue com Auto-Draft
                // Find default tax rule for this client (v5.0 logic placeholder)
                const taxRule = await prisma.taxRuleVersion.findFirst({
                  where: { createdById: { not: null } }, // Generic rule detection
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
                      appliedFormula: {
                        source: "XML_AUTOMATION",
                        type: extracted.type,
                        nfe_key: extracted.accessKey,
                        extracted_data: {
                          vNF: extracted.financials.totalValue.toString(),
                          vICMS: extracted.financials.vIcms.toString(),
                          vISS: extracted.financials.vIss.toString(),
                          vIPI: extracted.financials.vIpi.toString(),
                          items_count: extracted.items.length
                        }
                      },
                      status: "DRAFT",
                      createdById: document.uploadedById,
                      notes: `Gerado auto via ${extracted.type} ${extracted.accessKey}`,
                    }
                  });

                  await logAudit({
                    userId: "SYSTEM_AUTOMATION",
                    action: "SYSTEM_UPDATE",
                    resource: `DOCUMENT:${fileId}`,
                    details: { 
                      automation: "AUTO_DRAFT_CREATED", 
                      accessKey: extracted.accessKey,
                      type: extracted.type
                    },
                  });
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
