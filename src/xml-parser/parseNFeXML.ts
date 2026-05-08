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
        tpNF:          data.tpNF,
        totalValue:    data.financials.totalValue,
        vIcms:         data.financials.vIcms,
        vIpi:          data.financials.vIpi,
        bcIcms:        data.financials.bcIcms,
        vIcmsSt:       data.financials.vIcmsSt,
        vOutro:        data.financials.vOutro,
        nfeAccessKey:  data.accessKey,
        rawXml:        xmlContent,
        extraMetadata: {
          ...JSON.parse(JSON.stringify(data.financials, (_, v) => typeof v === 'bigint' ? v.toString() : v)),
          // Additional flattened keys for easier UI/Engine access
          vProd:         data.financials.vProd.toString(),
          vNf:           data.financials.totalValue.toString(),
          vIpi:          data.financials.vIpi.toString(),
          vIcms:         data.financials.vIcms.toString(),
          vSeg:          (data.financials.vSeg ?? 0n).toString(),
          vFrete:        (data.financials.vFrete ?? 0n).toString(),
          vOutro:        (data.financials.vOutro ?? 0n).toString(),
          vDesc:         (data.financials.vDesc ?? 0n).toString(),
          vBcSt:         (data.financials.bcIcmsSt ?? 0n).toString(),
          nfeAccessKey:  data.accessKey,
          parsedAt:      new Date().toISOString(),
          ncm: data.items[0]?.ncm || '00000000',
          cfop: data.items[0]?.cfop || '',
          cst: data.items[0]?.cst || '',
          csosn: data.items[0]?.csosn || '',
          uf_emitente: data.emitente?.uf || '',
          uf_destinatario: data.destinatario?.uf || '',
          emissao_at: data.dhEmi || new Date().toISOString(),
          valor_mercadoria_centavos: (data.financials.vProd ?? 0n).toString(),
          valor_ipi_centavos: (data.financials.vIpi ?? 0n).toString(),
          valor_frete_centavos: (data.financials.vFrete ?? 0n).toString(),
          valor_seguro_centavos: (data.financials.vSeg ?? 0n).toString(),
          valor_outro_centavos: (data.financials.vOutro ?? 0n).toString(),
          valor_desconto_centavos: (data.financials.vDesc ?? 0n).toString(),
          icms_origem_centavos: (data.financials.vIcms ?? 0n).toString(),
          base_calculo_centavos: (data.financials.bcIcms ?? 0n).toString(),
          icms_st_centavos: (data.financials.vIcmsSt ?? 0n).toString(),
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
