/**
 * @since v4.1 — Conference PDF Generator
 * Renders beautiful, brand-themed A4 reports using raw pdf-lib operations.
 * 100% serverless-safe, high-performance binary compiling.
 *
 * Typography: Helvetica / Helvetica-Bold
 * Layout: Slate-dark header banner, structured tables, automated page-breaks.
 * Language: English code & Pt-BR outputs (for client clarity).
 */

import { PDFDocument, StandardFonts, rgb, RGB } from "pdf-lib";
import { IXmlTotalizerResult, IAggregatedGroup } from "./types";

export class ConferencePdfGenerator {
  // Brand color palette
  private readonly darkBlue: RGB = rgb(0.058, 0.09, 0.16); // Slate 900 (#0f172a)
  private readonly cactosBlue: RGB = rgb(0.082, 0.396, 0.902); // #1565c0
  private readonly lightGray: RGB = rgb(0.961, 0.973, 0.98); // #f5f7fa
  private readonly borderGray: RGB = rgb(0.898, 0.917, 0.941); // #e2e8f0
  private readonly textDark: RGB = rgb(0.188, 0.243, 0.341); // #303e57
  private readonly textMuted: RGB = rgb(0.475, 0.549, 0.655); // #798c9f
  private readonly pureWhite: RGB = rgb(1.0, 1.0, 1.0);

  /**
   * Generates a compiled PDF document from totalizer aggregations.
   */
  public async generatePdfBinary(dados: IXmlTotalizerResult[]): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.create();
    
    // Load standard fonts
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // Initialize the first page
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let currentY = 800;
    let pageNumber = 1;

    // Helper: Draw header on the current page
    const drawHeader = (p: typeof page, pNum: number) => {
      // Dark Header Banner
      p.drawRectangle({
        x: 0,
        y: pageHeight - 65,
        width: pageWidth,
        height: 65,
        color: this.darkBlue,
      });

      // Branding Title
      p.drawText("CACTOS CONTABILIDADE", {
        x: 32,
        y: pageHeight - 32,
        size: 10,
        font: fontBold,
        color: this.cactosBlue,
      });

      p.drawText("Relatório de Conferência Fiscal de XMLs", {
        x: 32,
        y: pageHeight - 48,
        size: 12,
        font: fontBold,
        color: this.pureWhite,
      });

      // Date & Page Indicator
      const todayStr = new Date().toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      p.drawText(`Gerado em: ${todayStr}`, {
        x: pageWidth - 200,
        y: pageHeight - 32,
        size: 8,
        font: fontRegular,
        color: this.textMuted,
      });

      p.drawText(`Pág. ${pNum}`, {
        x: pageWidth - 60,
        y: pageHeight - 48,
        size: 8,
        font: fontRegular,
        color: this.textMuted,
      });
    };

    // Draw first page header
    drawHeader(page, pageNumber);
    currentY = 740;

    // Loop through each XML result
    for (const xmlNode of dados) {
      // Check page-break space for NFe level banner (requires at least 150 pt)
      if (currentY < 150) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        pageNumber++;
        drawHeader(page, pageNumber);
        currentY = 740;
      }

      // 1. Draw NFe Level Card Banner
      page.drawRectangle({
        x: 32,
        y: currentY - 50,
        width: pageWidth - 64,
        height: 50,
        color: this.lightGray,
        borderColor: this.borderGray,
        borderWidth: 1,
      });

      page.drawText(`Chave de Acesso: ${xmlNode.chaveAcesso}`, {
        x: 42,
        y: currentY - 18,
        size: 9,
        font: fontBold,
        color: this.textDark,
      });

      page.drawText(`Emitente: ${xmlNode.emitenteNome.toUpperCase()} (${xmlNode.emitenteCnpj})`, {
        x: 42,
        y: currentY - 32,
        size: 8,
        font: fontRegular,
        color: this.textMuted,
      });

      const totalValFormatted = this.formatDinheiro(xmlNode.valorTotalNota);
      page.drawText(`Total da Nota: R$ ${totalValFormatted}`, {
        x: pageWidth - 180,
        y: currentY - 24,
        size: 9,
        font: fontBold,
        color: this.darkBlue,
      });

      currentY -= 65;

      // 2. Draw Table Header
      // Column Coordinates & Widths:
      // Col 1: NCM (65 pt, X: 32)
      // Col 2: Segment (115 pt, X: 97)
      // Col 3: Rate (45 pt, X: 212)
      // Col 4: Base Calc (70 pt, X: 257)
      // Col 5: ICMS Calc (70 pt, X: 327)
      // Col 6: Legal Base / Decree (134 pt, X: 397)
      const colX = [32, 97, 212, 257, 327, 397];
      const colWidths = [65, 115, 45, 70, 70, 134];

      page.drawRectangle({
        x: 32,
        y: currentY - 18,
        width: pageWidth - 64,
        height: 18,
        color: this.darkBlue,
      });

      const headers = ["NCM", "Segmento", "Aliq.", "Base Calc.", "ICMS Calc.", "Base Legal / Decreto"];
      headers.forEach((h, idx) => {
        page.drawText(h, {
          x: colX[idx] + 4,
          y: currentY - 12,
          size: 7,
          font: fontBold,
          color: this.pureWhite,
        });
      });

      currentY -= 18;

      // 3. Draw Aggregated Group Rows
      if (xmlNode.agrupamentos.length === 0) {
        page.drawText("Nenhum item processado para esta nota fiscal.", {
          x: 42,
          y: currentY - 15,
          size: 8,
          font: fontRegular,
          color: this.textMuted,
        });
        currentY -= 25;
      } else {
        for (const row of xmlNode.agrupamentos) {
          // Check page break space for a table row (requires 22 pt)
          if (currentY < 120) {
            page = pdfDoc.addPage([pageWidth, pageHeight]);
            pageNumber++;
            drawHeader(page, pageNumber);
            currentY = 740;

            // Redraw table header on new page for continuity
            page.drawRectangle({
              x: 32,
              y: currentY - 18,
              width: pageWidth - 64,
              height: 18,
              color: this.darkBlue,
            });
            headers.forEach((h, idx) => {
              page.drawText(h, {
                x: colX[idx] + 4,
                y: currentY - 12,
                size: 7,
                font: fontBold,
                color: this.pureWhite,
              });
            });
            currentY -= 18;
          }

          // Alternating white/gray background rows
          page.drawRectangle({
            x: 32,
            y: currentY - 18,
            width: pageWidth - 64,
            height: 18,
            color: this.pureWhite,
            borderColor: this.borderGray,
            borderWidth: 0.5,
          });

          // Values
          const values = [
            row.ncm,
            row.segmento,
            this.formatAliquota(row.aliquota),
            `R$ ${this.formatDinheiro(row.baseCalculo)}`,
            `R$ ${this.formatDinheiro(row.valorIcms)}`,
            row.legalBase || "Exposto à Regra Geral",
          ];

          values.forEach((val, idx) => {
            // Trim long strings like segments or legal base to prevent column overflow
            let trimmed = val;
            const maxChars = idx === 1 ? 24 : idx === 5 ? 32 : 100;
            if (trimmed.length > maxChars) {
              trimmed = trimmed.substring(0, maxChars - 3) + "...";
            }

            page.drawText(trimmed, {
              x: colX[idx] + 4,
              y: currentY - 12,
              size: 6.5,
              font: idx === 0 || idx === 2 ? fontBold : fontRegular,
              color: this.textDark,
            });
          });

          currentY -= 18;
        }
      }

      currentY -= 20; // Margin after NFe section
    }

    return await pdfDoc.save();
  }

  /**
   * Helper: Scales BigInt centavos to readable decimal string (e.g. 150040n -> "1.500,40")
   */
  private formatDinheiro(valor: bigint): string {
    const doubleVal = Number(valor) / 100;
    return doubleVal.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  /**
   * Helper: Formats Basis Points to clean percentage (e.g. 1800 -> "18,00%")
   */
  private formatAliquota(bps: number): string {
    const doubleVal = bps / 100;
    return (
      doubleVal.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + "%"
    );
  }
}
