import { prisma } from "@/lib/db";
import { fiscalParser } from "@/lib/parser/factory";

/**
 * @since v11.3 — parseNfseXML
 * Extracts metadata from NFSe XML and updates the document record.
 */
export async function parseNfseXML(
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
        tpNF:          data.tpNF ?? 1, // NFSe is usually output
        totalValue:    data.financials.totalValue,
        vIss:          data.financials.vIss,
        vIssRetido:    data.financials.vIssRetido,
        vPisRetido:    data.financials.vPisRetido,
        vCofinsRetido: data.financials.vCofinsRetido,
        vCsllRetido:   data.financials.vCsllRetido,
        vIrRetido:     data.financials.vIrRetido,
        vInssRetido:   data.financials.vInssRetido,
        issAliquota:   data.financials.aliqIcmsRef ? BigInt(Math.round(data.financials.aliqIcmsRef * 100)) : 0n,
        rawXml:        xmlContent,
        extraMetadata: {
          ...data,
          emissao_at: data.dhEmi || new Date().toISOString(),
          uf_emitente: data.emitente?.uf || '',
          uf_destinatario: data.destinatario?.uf || '',
        } as any,
        parseStatus:   'completed',
      },
    });

    console.info(`[parseNfseXML] Document ${documentId} parsed successfully.`);
  } catch (error: any) {
    console.error(`[parseNfseXML] Failed to parse document ${documentId}:`, error);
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
