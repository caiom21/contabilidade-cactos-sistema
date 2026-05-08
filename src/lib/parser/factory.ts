import { XMLParser } from "fast-xml-parser";
import { FiscalDocumentData, IFiscalParserStrategy } from "./types";
import { NFeV4Strategy } from "./strategies/nfe-v4";
import { NFSeAbrasfStrategy } from "./strategies/nfse-abrasf";
import { NfseNationalStrategy } from "./strategies/nfse-national";

class FiscalParserFactory {
  private parser: XMLParser;
  private strategies: IFiscalParserStrategy[];

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      isArray: (name) => ["det"].includes(name),
      parseTagValue: true,
      trimValues: true,
      removeNSPrefix: true,
    });

    this.strategies = [
      new NFeV4Strategy(),
      new NfseNationalStrategy(),
      new NFSeAbrasfStrategy()
    ];
  }

  /**
   * Ponto de entrada único para processamento de XML fiscal
   */
  public parse(xmlContent: string): FiscalDocumentData {
    try {
      const jsonObj = this.parser.parse(xmlContent);
      
      const strategy = this.strategies.find(s => s.canParse(xmlContent, jsonObj));
      
      if (!strategy) {
        throw new Error("Layout de XML não suportado. O sistema aceita NF-e (v4.0) e NFS-e (Padrão ABRASF).");
      }

      return strategy.parse(jsonObj);
    } catch (error: any) {
      console.error("[FISCAL_PARSER_ERROR]", error);
      throw error;
    }
  }
}

export const fiscalParser = new FiscalParserFactory();
