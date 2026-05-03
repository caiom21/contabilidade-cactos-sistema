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
        // Store the full extracted metadata in the JSON field
        extraMetadata: {
          ...data,
          ncms_detectados: data.items.map(i => i.ncm).filter(Boolean),
          icms_origem_centavos: Number(data.financials.vIcms),
          base_calculo_centavos: Number(data.financials.bcIcms),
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
