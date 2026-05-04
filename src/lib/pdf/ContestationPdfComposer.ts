/**
 * @since v11.0 — ContestationPdfComposer
 *
 * Composes a batch contestation PDF from one or more ContestationDraft records.
 * All composition happens in memory — no temp files written to disk.
 *
 * Security contract (SDD v11.0 §4.2):
 *   - Input data comes exclusively from validated DB records (never raw user input)
 *   - No file system access (`fs`) — pure buffer I/O via pdf-lib
 *   - Output buffer is discarded after response is sent
 */

import { PDFDocument, PDFFont, PDFPage, PageSizes, rgb, StandardFonts } from 'pdf-lib';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ContestationDraftRow {
  id:              string;
  documentId:      string;
  clientId:        string;
  icmsDestacado:   bigint;   // centavos BigInt
  icmsCorreto:     bigint;   // centavos BigInt
  divergencia:     bigint;   // centavos BigInt
  fundamentoLegal: string;
  textoRascunho:   string;
  createdAt:       Date;
  // Joined from Document
  document?: {
    fileName:    string;
    accessKey?:  string | null;
    nfeAccessKey?: string | null;
    extraMetadata?: Record<string, unknown> | null;
  };
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MARGIN        = 50;
const LINE_HEIGHT   = 16;
const PAGE_WIDTH    = PageSizes.A4[0];  // 595.28 pt
const PAGE_HEIGHT   = PageSizes.A4[1]; // 841.89 pt
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Converts centavos BigInt to formatted BRL string, e.g. 10050n → "R$ 100,50" */
function centavosToReais(c: bigint): string {
  const reais    = Number(c) / 100;
  return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Extracts NF-e access key from the draft's document, with fallback. */
function getAccessKey(draft: ContestationDraftRow): string {
  return (
    draft.document?.nfeAccessKey ??
    draft.document?.accessKey ??
    (draft.document?.extraMetadata?.['nfe_access_key'] as string | undefined) ??
    'N/D'
  );
}

/** Extracts emitter CNPJ from extraMetadata, with fallback. */
function getEmitenteCnpj(draft: ContestationDraftRow): string {
  return (
    (draft.document?.extraMetadata?.['emitente_cnpj'] as string | undefined) ??
    'N/D'
  );
}

/** Extracts emitter name from extraMetadata, with fallback. */
function getEmitenteNome(draft: ContestationDraftRow): string {
  return (
    (draft.document?.extraMetadata?.['emitente_nome'] as string | undefined) ??
    'Fornecedor não identificado'
  );
}

// ─── Composer Class ───────────────────────────────────────────────────────────

export class ContestationPdfComposer {

  /**
   * Composes a batch contestation PDF and returns it as a Uint8Array.
   * Each draft becomes a dedicated section; a cover page is prepended.
   *
   * @param drafts     - Array of ContestationDraft records (already validated for clientId).
   * @param clientName - Name of the accounting client for the cover page header.
   * @returns          - PDF buffer ready to be streamed as `application/pdf`.
   */
  async compose(drafts: ContestationDraftRow[], clientName: string): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();

    // Embed standard fonts (no external font fetching)
    const fontBold   = await pdf.embedFont(StandardFonts.HelveticaBold);
    const fontNormal = await pdf.embedFont(StandardFonts.Helvetica);

    // ── Cover page ────────────────────────────────────────────────────────────
    await this.drawCoverPage(pdf, fontBold, fontNormal, drafts, clientName);

    // ── One section per draft ─────────────────────────────────────────────────
    for (let i = 0; i < drafts.length; i++) {
      await this.drawDraftSection(pdf, fontBold, fontNormal, drafts[i], i + 1, drafts.length);
    }

    return pdf.save();
  }

  // ─── Cover Page ─────────────────────────────────────────────────────────────

  private async drawCoverPage(
    pdf:        PDFDocument,
    fontBold:   PDFFont,
    fontNormal: PDFFont,
    drafts:     ContestationDraftRow[],
    clientName: string,
  ): Promise<void> {
    const page = pdf.addPage(PageSizes.A4);
    let   y    = PAGE_HEIGHT - MARGIN;

    // Watermark "RASCUNHO"
    this.drawWatermark(page, fontBold);

    // Header bar
    page.drawRectangle({
      x: MARGIN, y: y - 60,
      width: CONTENT_WIDTH, height: 60,
      color: rgb(0.11, 0.20, 0.36),  // deep navy #1C3360
    });

    page.drawText('CONTESTAÇÃO TÉCNICA DE ICMS — LOTE', {
      x: MARGIN + 12, y: y - 36,
      size: 14, font: fontBold, color: rgb(1, 1, 1),
    });
    page.drawText('Documento gerado automaticamente pelo Sistema Cactos', {
      x: MARGIN + 12, y: y - 52,
      size: 8, font: fontNormal, color: rgb(0.75, 0.85, 1),
    });

    y -= 80;

    // Client info block
    this.drawLabelValue(page, fontBold, fontNormal, 'Cliente:', clientName, y);         y -= LINE_HEIGHT * 1.5;
    this.drawLabelValue(page, fontBold, fontNormal, 'Data de Emissão:', new Date().toLocaleDateString('pt-BR', { dateStyle: 'full' }), y); y -= LINE_HEIGHT * 1.5;
    this.drawLabelValue(page, fontBold, fontNormal, 'Total de NFs Contestadas:', String(drafts.length), y); y -= LINE_HEIGHT * 1.5;

    const totalDivergencia = drafts.reduce((acc, d) => acc + d.divergencia, 0n);
    const totalRecuperavel = drafts.reduce((acc, d) => acc + (d.icmsCorreto > d.icmsDestacado ? d.icmsCorreto - d.icmsDestacado : d.icmsDestacado - d.icmsCorreto), 0n);

    this.drawLabelValue(page, fontBold, fontNormal, 'Divergência Total Apurada:', centavosToReais(totalDivergencia), y); y -= LINE_HEIGHT * 1.5;
    this.drawLabelValue(page, fontBold, fontNormal, 'Potencial de Recuperação:', centavosToReais(totalRecuperavel), y); y -= LINE_HEIGHT * 3;

    // Divider
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    y -= LINE_HEIGHT * 1.5;

    // Summary table header
    page.drawText('ÍNDICE DE NOTAS FISCAIS CONTESTADAS', {
      x: MARGIN, y,
      size: 9, font: fontBold, color: rgb(0.11, 0.20, 0.36),
    });
    y -= LINE_HEIGHT * 1.5;

    const colWidths = [30, 200, 110, 110, 95];
    const headers   = ['#', 'Emitente', 'ICMS Destacado', 'ICMS Correto', 'Divergência'];

    this.drawTableRow(page, fontBold, y, headers, colWidths, true);
    y -= LINE_HEIGHT * 1.3;

    for (let i = 0; i < drafts.length; i++) {
      const d    = drafts[i];
      const row  = [
        String(i + 1),
        this.truncate(getEmitenteNome(d), 30),
        centavosToReais(d.icmsDestacado),
        centavosToReais(d.icmsCorreto),
        centavosToReais(d.divergencia),
      ];
      this.drawTableRow(page, fontNormal, y, row, colWidths, false);
      y -= LINE_HEIGHT * 1.2;

      if (y < MARGIN + 40) break; // prevent overflow on cover; drafts continue on next pages
    }

    // Footer
    this.drawFooter(page, fontNormal, 1, -1); // -1 = total unknown at cover time
  }

  // ─── Draft Section ───────────────────────────────────────────────────────────

  private async drawDraftSection(
    pdf:        PDFDocument,
    fontBold:   PDFFont,
    fontNormal: PDFFont,
    draft:      ContestationDraftRow,
    index:      number,
    total:      number,
  ): Promise<void> {
    const page = pdf.addPage(PageSizes.A4);
    let   y    = PAGE_HEIGHT - MARGIN;

    this.drawWatermark(page, fontBold);

    // Section header
    page.drawRectangle({
      x: MARGIN, y: y - 44,
      width: CONTENT_WIDTH, height: 44,
      color: rgb(0.95, 0.96, 0.98),
    });
    page.drawText(`CONTESTAÇÃO Nº ${String(index).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, {
      x: MARGIN + 8, y: y - 20,
      size: 11, font: fontBold, color: rgb(0.11, 0.20, 0.36),
    });
    page.drawText(`Gerado em ${new Date().toLocaleString('pt-BR')}`, {
      x: MARGIN + 8, y: y - 36,
      size: 8, font: fontNormal, color: rgb(0.4, 0.4, 0.4),
    });

    y -= 60;

    // NF identification block
    page.drawText('DADOS DA OPERAÇÃO', { x: MARGIN, y, size: 9, font: fontBold, color: rgb(0.11, 0.20, 0.36) });
    y -= LINE_HEIGHT * 1.3;

    this.drawLabelValue(page, fontBold, fontNormal, 'Emitente (CNPJ):', getEmitenteCnpj(draft), y); y -= LINE_HEIGHT * 1.3;
    this.drawLabelValue(page, fontBold, fontNormal, 'Razão Social:', getEmitenteNome(draft), y); y -= LINE_HEIGHT * 1.3;
    this.drawLabelValue(page, fontBold, fontNormal, 'Chave de Acesso NF-e:', getAccessKey(draft), y); y -= LINE_HEIGHT * 1.3;
    this.drawLabelValue(page, fontBold, fontNormal, 'Data de Emissão do Rascunho:', draft.createdAt.toLocaleDateString('pt-BR'), y); y -= LINE_HEIGHT * 2;

    // Divergence block
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    y -= LINE_HEIGHT * 1.5;

    page.drawText('DIVERGÊNCIA IDENTIFICADA', { x: MARGIN, y, size: 9, font: fontBold, color: rgb(0.11, 0.20, 0.36) });
    y -= LINE_HEIGHT * 1.3;

    const divRows = [
      ['Valor de ICMS na NF (destacado):', centavosToReais(draft.icmsDestacado)],
      ['Valor de ICMS correto (calculado):', centavosToReais(draft.icmsCorreto)],
      ['Diferença apurada (ICMS):', centavosToReais(draft.divergencia)],
    ];

    for (const [label, value] of divRows) {
      this.drawLabelValue(page, fontBold, fontNormal, label, value, y);
      y -= LINE_HEIGHT * 1.3;
    }

    // Highlight divergence value in a box
    y -= 4;
    page.drawRectangle({
      x: MARGIN, y: y - 28,
      width: CONTENT_WIDTH, height: 28,
      color: rgb(0.98, 0.94, 0.88),
      borderColor: rgb(0.85, 0.60, 0.20),
      borderWidth: 0.8,
    });
    page.drawText(`Atenção: Divergência total apurada: ${centavosToReais(draft.divergencia)}`, {
      x: MARGIN + 10, y: y - 18,
      size: 10, font: fontBold, color: rgb(0.6, 0.35, 0.0),
    });
    y -= 44;

    // Legal basis
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    y -= LINE_HEIGHT * 1.5;

    page.drawText('FUNDAMENTO LEGAL', { x: MARGIN, y, size: 9, font: fontBold, color: rgb(0.11, 0.20, 0.36) });
    y -= LINE_HEIGHT * 1.3;

    y = this.drawWrappedText(page, fontNormal, draft.fundamentoLegal, MARGIN, y, CONTENT_WIDTH, 9, rgb(0.2, 0.2, 0.2));
    y -= LINE_HEIGHT * 2;

    // Letter body
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
    y -= LINE_HEIGHT * 1.5;

    page.drawText('TEXTO DO RASCUNHO DE CONTESTAÇÃO', { x: MARGIN, y, size: 9, font: fontBold, color: rgb(0.11, 0.20, 0.36) });
    y -= LINE_HEIGHT * 1.5;

    this.drawWrappedText(page, fontNormal, draft.textoRascunho, MARGIN, y, CONTENT_WIDTH, 8.5, rgb(0.15, 0.15, 0.15));

    // Footer
    this.drawFooter(page, fontNormal, index + 1, total + 1);
  }

  // ─── Drawing Utilities ───────────────────────────────────────────────────────

  /** Draws "RASCUNHO" diagonal watermark across the page. */
  private drawWatermark(page: PDFPage, fontBold: PDFFont): void {
    page.drawText('RASCUNHO', {
      x: 130, y: 280,
      size: 72, font: fontBold,
      color: rgb(0.9, 0.9, 0.9),
      rotate: { type: 'degrees', angle: 45 } as any,
      opacity: 0.25,
    });
  }

  /** Draws a footer line with page number. */
  private drawFooter(page: PDFPage, fontNormal: PDFFont, pageNum: number, totalPages: number): void {
    const footerY = MARGIN - 20;
    page.drawLine({
      start: { x: MARGIN, y: footerY + 12 },
      end:   { x: PAGE_WIDTH - MARGIN, y: footerY + 12 },
      thickness: 0.4, color: rgb(0.75, 0.75, 0.75),
    });
    const pageStr = totalPages > 0 ? `Página ${pageNum} de ${totalPages}` : `Página ${pageNum}`;
    page.drawText(`Sistema Cactos — Contestação Técnica de ICMS  |  ${pageStr}`, {
      x: MARGIN, y: footerY,
      size: 7, font: fontNormal, color: rgb(0.55, 0.55, 0.55),
    });
  }

  /** Draws a label/value pair on the same line. */
  private drawLabelValue(
    page:       PDFPage,
    fontBold:   PDFFont,
    fontNormal: PDFFont,
    label:      string,
    value:      string,
    y:          number,
  ): void {
    page.drawText(label, { x: MARGIN, y, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.3) });
    page.drawText(value, { x: MARGIN + 160, y, size: 9, font: fontNormal, color: rgb(0.1, 0.1, 0.1) });
  }

  /** Draws a table row (header or data) with given column widths. */
  private drawTableRow(
    page:      PDFPage,
    font:      PDFFont,
    y:         number,
    cells:     string[],
    widths:    number[],
    isHeader:  boolean,
  ): void {
    if (isHeader) {
      page.drawRectangle({
        x: MARGIN, y: y - LINE_HEIGHT + 2,
        width: CONTENT_WIDTH, height: LINE_HEIGHT,
        color: rgb(0.11, 0.20, 0.36),
      });
    }

    let x = MARGIN + 4;
    for (let i = 0; i < cells.length; i++) {
      page.drawText(this.truncate(cells[i], Math.floor(widths[i] / 6)), {
        x, y: y - LINE_HEIGHT + 5,
        size: 8, font,
        color: isHeader ? rgb(1, 1, 1) : rgb(0.15, 0.15, 0.15),
      });
      x += widths[i];
    }
  }

  /**
   * Draws multi-line wrapped text within a given width.
   * Returns the Y position after the last drawn line.
   */
  private drawWrappedText(
    page:      PDFPage,
    font:      PDFFont,
    text:      string,
    x:         number,
    y:         number,
    maxWidth:  number,
    fontSize:  number,
    color:     ReturnType<typeof rgb>,
  ): number {
    const paragraphs = text.split('\n');
    let currentY = y;

    for (const paragraph of paragraphs) {
      if (currentY < MARGIN + 30) break; // guard against overflow

      const words  = paragraph.split(' ');
      let   line   = '';

      for (const word of words) {
        const testLine  = line ? `${line} ${word}` : word;
        const testWidth = font.widthOfTextAtSize(testLine, fontSize);

        if (testWidth > maxWidth && line) {
          page.drawText(line, { x, y: currentY, size: fontSize, font, color });
          currentY -= LINE_HEIGHT;
          line = word;
        } else {
          line = testLine;
        }
      }

      if (line) {
        page.drawText(line, { x, y: currentY, size: fontSize, font, color });
        currentY -= LINE_HEIGHT;
      }

      currentY -= 4; // paragraph spacing
    }

    return currentY;
  }

  /** Truncates a string to a max length with ellipsis. */
  private truncate(str: string, maxLen: number): string {
    return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
  }
}
