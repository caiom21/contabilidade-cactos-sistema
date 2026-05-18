/**
 * @since v4.1 — Conference Report Worker
 * pg-boss worker subscribing to background report generation requests.
 * Executes queries for raw XML payloads, aggregates tax segments, generates PDFs,
 * uploads to private storage, and issues secure presigned download URLs.
 *
 * Fully resilient with global catch blocks to persist error messages.
 * Language: English.
 */

import { prisma } from "@/lib/db";
import { downloadDocument, uploadDocumentAdmin, getPresignedUrl } from "@/lib/storage";
import { XmlReportAggregationService } from "./XmlReportAggregationService";
import { ConferencePdfGenerator } from "./ConferencePdfGenerator";
import { ConferenceReportJobData } from "@/lib/queue/boss";

export class ConferenceReportWorker {
  private aggregationService = new XmlReportAggregationService();
  private pdfGenerator = new ConferencePdfGenerator();

  /**
   * Main work consumer executed by pg-boss.
   */
  public async handleJob(job: { data: ConferenceReportJobData }): Promise<void> {
    const { reportId, userId, xmlIds, estadoDestino } = job.data;
    console.info(`[Worker] Starting conference report generation job ${reportId} for user ${userId}. Total XMLs: ${xmlIds.length}`);

    // 1. Mark report status as PROCESSING
    await prisma.relatorioConferencia.update({
      where: { id: reportId },
      data: { status: "PROCESSING" },
    });

    try {
      // 2. Fetch documents from the database
      const docs = await prisma.document.findMany({
        where: {
          id: { in: xmlIds },
        },
        select: {
          id: true,
          rawXml: true,
          storagePath: true,
        },
      });

      // Filter documents using security helper (BOLA / Multi-tenant Isolation Mitigation)
      const { checkDocumentPermission } = await import("@/lib/rbac/access-control");
      const allowedDocs = [];
      for (const doc of docs) {
        if (await checkDocumentPermission(userId, doc.id, "VIEW")) {
          allowedDocs.push(doc);
        }
      }

      if (allowedDocs.length === 0) {
        throw new Error("Nenhum XML está autorizado para o usuário proprietário do relatório.");
      }

      const xmlPayloads: string[] = [];

      for (const doc of allowedDocs) {
        if (doc.rawXml) {
          xmlPayloads.push(doc.rawXml);
        } else if (doc.storagePath) {
          try {
            // Fallback: download from Supabase Storage bucket 'documents'
            const buffer = await downloadDocument(doc.storagePath, "documents");
            const xmlStr = buffer.toString("utf-8");
            xmlPayloads.push(xmlStr);
          } catch (err: any) {
            console.error(`[Worker] Failed to download XML for document ${doc.id} from path ${doc.storagePath}: ${err.message}`);
          }
        }
      }

      if (xmlPayloads.length === 0) {
        throw new Error("Nenhum XML válido pôde ser carregado a partir do banco de dados ou do storage.");
      }

      // 3. Aggregate fiscal items
      const aggregatedResult = await this.aggregationService.processConferenceReport(
        xmlPayloads,
        estadoDestino
      );

      // 4. Generate PDF binary using pdf-lib
      const pdfBytes = await this.pdfGenerator.generatePdfBinary(aggregatedResult);

      // 5. Upload finished PDF to Supabase private storage
      const storagePath = `${userId}/${reportId}.pdf`;
      await uploadDocumentAdmin(
        storagePath,
        Buffer.from(pdfBytes),
        "relatorios-fiscais",
        "application/pdf"
      );

      // 6. Generate secure signed URL for report (expires in 24 hours = 86400s)
      const presignedUrl = await getPresignedUrl(storagePath, "relatorios-fiscais", 86400);

      // 7. Update report status to COMPLETED
      await prisma.relatorioConferencia.update({
        where: { id: reportId },
        data: {
          status: "COMPLETED",
          pdfUrl: presignedUrl,
        },
      });

      console.info(`[Worker] Conference report ${reportId} completed successfully.`);

    } catch (error: any) {
      console.error(`[Worker] Failure compiling report ${reportId}:`, error.message);
      
      // Update database record with failure metrics
      await prisma.relatorioConferencia.update({
        where: { id: reportId },
        data: {
          status: "FAILED",
          errorMessage: error.message || "Erro desconhecido durante o processamento assíncrono.",
        },
      });

      throw error; // Let pg-boss know the job failed
    }
  }
}
