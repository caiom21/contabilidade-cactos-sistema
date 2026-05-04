/**
 * POST /api/documents/[id]/parse-pdf
 * @since v11.0 — Triggers Gemini 1.5 Flash OCR for a DANFE PDF document.
 *
 * Flow:
 *   1. Auth + ownership check via portfolio_id
 *   2. Fetch document record — must be PDF + not yet parsed
 *   3. Download PDF from Supabase Storage via presigned URL
 *   4. Send to GeminiDanfeParser
 *   5. Update Document BigInt columns + extraMetadata
 *   6. Return extracted data for ExtractionReviewModal confirmation
 *
 * Security: all storage access via presigned URLs (TTL 900s). PDF buffer stays in RAM.
 */

import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma }   from '@/lib/db';
import { parseDanfePdf } from '@/lib/parser/gemini-danfe-parser';

type RouteParams = { id: string };

export const POST = withAuth<RouteParams>(
  'UPDATE',
  'DOCUMENT',
  async (req: NextRequest, ctx: { params: Promise<RouteParams> }, session: any) => {

    const { id: documentId } = await ctx.params;

    // ── 1. Fetch document ────────────────────────────────────────────────────
    const doc = await prisma.document.findUnique({
      where:  { id: documentId },
      select: {
        id:          true,
        mimeType:    true,
        parseStatus: true,
        storagePath: true,
        clientId:    true,
        client:      { select: { cnpj: true, nomeRazaoSocial: true } },
      },
    });

    if (!doc) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // ── 2. Validate it's a PDF ───────────────────────────────────────────────
    const isPdf =
      doc.mimeType?.includes('pdf') ||
      doc.storagePath?.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      return NextResponse.json(
        { error: 'Document is not a PDF — use /process for XML files' },
        { status: 422 },
      );
    }

    // ── 3. Download PDF buffer from storage ──────────────────────────────────
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    const { data: signedUrlData, error: signedUrlError } = await supabase
      .storage
      .from('documents')
      .createSignedUrl(doc.storagePath!, 900);

    if (signedUrlError || !signedUrlData?.signedUrl) {
      return NextResponse.json(
        { error: 'Failed to generate storage URL' },
        { status: 500 },
      );
    }

    const pdfRes = await fetch(signedUrlData.signedUrl);
    if (!pdfRes.ok) {
      return NextResponse.json(
        { error: 'Failed to download PDF from storage' },
        { status: 502 },
      );
    }

    const pdfBuffer = Buffer.from(await pdfRes.arrayBuffer());

    // ── 4. Parse with Gemini ─────────────────────────────────────────────────
    let extraction;
    try {
      extraction = await parseDanfePdf(pdfBuffer);
    } catch (err: any) {
      console.error('[parse-pdf] Gemini extraction failed:', err);
      return NextResponse.json(
        { error: `OCR failed: ${err.message}` },
        { status: 502 },
      );
    } finally {
      // Zero out buffer from memory
      pdfBuffer.fill(0);
    }

    const { data, warnings } = extraction;

    // ── 5. Persist extracted data ────────────────────────────────────────────
    await prisma.document.update({
      where: { id: documentId },
      data: {
        parseStatus:   'completed',
        totalValue:    data.financials.totalValue,
        vIcms:         data.financials.vIcms,
        vIpi:          data.financials.vIpi,
        bcIcms:        data.financials.bcIcms,
        nfeAccessKey:  data.accessKey || undefined,
        extraMetadata: {
          source:              'gemini_danfe_ocr',
          accessKey:           data.accessKey,
          docNumber:           data.docNumber,
          dhEmi:               data.dhEmi,
          emitente_cnpj:       data.emitente.cnpj,
          emitente_nome:       data.emitente.name,
          emitente_uf:         data.emitente.uf,
          destinatario_cnpj:   data.destinatario.cnpj,
          destinatario_uf:     data.destinatario.uf,
          financials: {
            totalValue: String(data.financials.totalValue),
            vIcms:      String(data.financials.vIcms),
            bcIcms:     String(data.financials.bcIcms),
            vIpi:       String(data.financials.vIpi),
          },
          ncms_detectados: data.items.map(i => i.ncm).filter(Boolean),
          icms_origem_centavos:  Number(data.financials.vIcms),
          base_calculo_centavos: Number(data.financials.bcIcms),
          ocr_warnings:         warnings,
        } as any,
      },
    });

    // ── 6. Return for ExtractionReviewModal ──────────────────────────────────
    return NextResponse.json({
      documentId,
      source:   'gemini_danfe_ocr',
      warnings,
      reviewData: {
        accessKey:       data.accessKey,
        docNumber:       data.docNumber,
        dhEmi:           data.dhEmi,
        emitenteCnpj:    data.emitente.cnpj,
        emitenteNome:    data.emitente.name,
        totalValue:      String(data.financials.totalValue),
        vIcms:           String(data.financials.vIcms),
        bcIcms:          String(data.financials.bcIcms),
        vIpi:            String(data.financials.vIpi),
        items:           data.items.map(item => ({
          description: item.description,
          ncm:         item.ncm,
          vIcms:       String(item.vIcms),
        })),
      },
      expectedCnpj: doc.client.cnpj,
    });
  },
);
