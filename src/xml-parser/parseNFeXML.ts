import { prisma } from "@/lib/db";
import { fiscalParser } from "@/lib/parser/factory";

/**
 * @since v11.0 — parseNFeXML
 * Bridge between the new FiscalParserFactory and the Document model.
 * Extracts metadata from XML and updates the document record.
 */
export async function parseNFeXML(
  xmlContent: string,
  documentId: string,
  clientId:   string
): Promise<void> {
  try {
    const data = fiscalParser.parse(xmlContent);

    // Update document with extracted metadata
    await prisma.document.update({
      where: { id: documentId },
      data: {
        totalValue:    data.financials.totalValue,
        vIcms:         data.financials.vIcms,
        vIpi:          data.financials.vIpi,
        bcIcms:        data.financials.bcIcms,
        vIcmsSt:       data.financials.vIcmsSt,
        vOutro:        data.financials.vOutro,
        rawXml:        xmlContent,
        // Store the full extracted metadata in the JSON field with flattened keys for the Tax Engine
        extraMetadata: {
          ...data,
          ncm: data.items[0]?.ncm || '00000000',
          cfop: data.items[0]?.cfop || '',
          uf_emitente: data.emitente?.uf || '',
          uf_destinatario: data.destinatario?.uf || '',
          emissao_at: data.dhEmi || new Date().toISOString(),
          valor_mercadoria_centavos: data.financials.vProd,
          valor_ipi_centavos: data.financials.vIpi,
          icms_origem_centavos: data.financials.vIcms,
          base_calculo_centavos: data.financials.bcIcms,
          icms_st_centavos: data.financials.vIcmsSt,
          ncms_detectados: data.items.map(i => i.ncm).filter(Boolean),
        } as any,
        parseStatus:   'completed',
      },
    });

    console.info(`[parseNFeXML] Document ${documentId} parsed successfully.`);
  } catch (error: any) {
    console.error(`[parseNFeXML] Failed to parse document ${documentId}:`, error);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        parseStatus: 'failed',
        extraMetadata: {
          parse_error: error.message,
        } as any,
      },
    });
    throw error;
  }
}
