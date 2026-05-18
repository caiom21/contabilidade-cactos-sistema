/**
 * @since v4.1 — Conference Report API Handler (POST)
 * Accepts a list of document IDs (xmlIds) and a target state (estadoDestino).
 * Implements a hybrid boundary:
 * - <= 15 XMLs: Synchronous processing, instant PDF streaming, storage backup.
 * - > 15 XMLs: Asynchronous delegation via pg-boss, background processing.
 *
 * Security: protected by withAuth('READ', 'REPORTS') RBAC.
 * Language: English.
 */

import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { getBoss, QUEUE_CONFERENCE_REPORT } from "@/lib/queue/boss";
import { XmlReportAggregationService } from "@/lib/reports/conference/XmlReportAggregationService";
import { ConferencePdfGenerator } from "@/lib/reports/conference/ConferencePdfGenerator";
import { uploadDocumentAdmin, getPresignedUrl } from "@/lib/storage";

export const runtime = "nodejs"; // Required for pg-boss and pdf-lib operations

export const POST = withAuth("READ", "REPORTS", async (req, ctx, session) => {
  try {
    const body = await req.json();
    const { xmlIds, estadoDestino } = body;

    if (!xmlIds || !Array.isArray(xmlIds) || xmlIds.length === 0) {
      return NextResponse.json(
        { error: "A lista de IDs de XMLs (xmlIds) é obrigatória e não pode ser vazia." },
        { status: 400 }
      );
    }

    if (!estadoDestino || typeof estadoDestino !== "string") {
      return NextResponse.json(
        { error: "O estado de destino (estadoDestino) é obrigatório." },
        { status: 400 }
      );
    }

    // 1. Validate document permissions (BOLA / Multi-tenant Isolation Mitigation)
    const { checkDocumentPermission } = await import("@/lib/rbac/access-control");
    const allowedXmlIds: string[] = [];
    for (const id of xmlIds) {
      if (await checkDocumentPermission(session.user.id, id, "VIEW")) {
        allowedXmlIds.push(id);
      }
    }

    if (allowedXmlIds.length === 0) {
      return NextResponse.json(
        { error: "Nenhum dos XMLs solicitados está autorizado para o seu usuário." },
        { status: 403 }
      );
    }

    // 2. Create a tracking record in the database
    const report = await prisma.relatorioConferencia.create({
      data: {
        userId: session.user.id,
        tenantId: session.user.tenantId,
        status: "PENDING",
        totalXmls: allowedXmlIds.length,
      },
    });

    // 3. Hybrid Boundary Check
    if (allowedXmlIds.length <= 15) {
      console.info(`[API] Processing synchronous conference report ${report.id} for ${allowedXmlIds.length} XMLs.`);
      
      // Update report status to PROCESSING
      await prisma.relatorioConferencia.update({
        where: { id: report.id },
        data: { status: "PROCESSING" },
      });

      // Load documents from Postgres
      const docs = await prisma.document.findMany({
        where: { id: { in: allowedXmlIds } },
        select: { id: true, rawXml: true, storagePath: true },
      });

      const xmlPayloads: string[] = [];
      const { downloadDocument } = await import("@/lib/storage");

      for (const doc of docs) {
        if (doc.rawXml) {
          xmlPayloads.push(doc.rawXml);
        } else if (doc.storagePath) {
          try {
            const buffer = await downloadDocument(doc.storagePath, "documents");
            xmlPayloads.push(buffer.toString("utf-8"));
          } catch (err: any) {
            console.error(`[API] Failed to fetch XML for document ${doc.id}: ${err.message}`);
          }
        }
      }

      if (xmlPayloads.length === 0) {
        throw new Error("Nenhum XML válido pôde ser carregado do banco ou do storage.");
      }

      // Aggregate and generate PDF
      const aggregationService = new XmlReportAggregationService();
      const aggregated = await aggregationService.processConferenceReport(xmlPayloads, estadoDestino);

      const pdfGenerator = new ConferencePdfGenerator();
      const pdfBytes = await pdfGenerator.generatePdfBinary(aggregated);

      // Async/Background Backup to Storage for consistent history
      const storagePath = `${session.user.id}/${report.id}.pdf`;
      
      // Run upload in background to not block response stream
      uploadDocumentAdmin(
        storagePath,
        Buffer.from(pdfBytes),
        "relatorios-fiscais",
        "application/pdf"
      ).then(async () => {
        const presignedUrl = await getPresignedUrl(storagePath, "relatorios-fiscais", 86400);
        await prisma.relatorioConferencia.update({
          where: { id: report.id },
          data: {
            status: "COMPLETED",
            pdfUrl: presignedUrl,
          },
        });
      }).catch((err) => {
        console.error(`[API] Background PDF backup upload failed for report ${report.id}:`, err);
      });

      // Stream PDF instantly back to client
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="relatorio-conferencia-${estadoDestino.toLowerCase()}.pdf"`,
          "Content-Length": pdfBytes.length.toString(),
        },
      });

    } else {
      console.info(`[API] Delegating async conference report ${report.id} for ${allowedXmlIds.length} XMLs to pg-boss.`);
      
      // Dispatch background worker job via pg-boss
      const boss = await getBoss();
      await boss.send(QUEUE_CONFERENCE_REPORT, {
        reportId: report.id,
        userId: session.user.id,
        xmlIds: allowedXmlIds,
        estadoDestino,
      });

      return NextResponse.json({
        ok: true,
        reportId: report.id,
        async: true,
        status: "PENDING",
      });
    }

  } catch (error: any) {
    console.error("[API] Error in conference report generation route:", error);
    return NextResponse.json(
      { error: "Erro interno ao gerar o relatório fiscal de conferência.", details: error.message },
      { status: 500 }
    );
  }
});
