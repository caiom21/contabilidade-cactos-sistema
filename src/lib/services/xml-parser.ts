/**
 * Legacy service wrapper to maintain backward compatibility while using the new v6.0 Parser Engine
 */
import { fiscalParser } from "../parser/factory";
import { FiscalDocumentData } from "../parser/types";

export interface ExtractedXMLEntity extends FiscalDocumentData {
  emitente: FiscalDocumentData["emitente"];
  destinatario: FiscalDocumentData["destinatario"];
  financials: FiscalDocumentData["financials"];
  items: FiscalDocumentData["items"];
}

export class XMLParserService {
  public parse(xmlContent: string): ExtractedXMLEntity {
    const data = fiscalParser.parse(xmlContent);
    return data as ExtractedXMLEntity;
  }
}

export const xmlParser = new XMLParserService();
