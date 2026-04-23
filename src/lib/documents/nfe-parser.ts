import { XMLParser } from "fast-xml-parser";
import { toCents } from "@/lib/utils/money";

export interface NFeMetadata {
  nNF: string;
  dhEmi: string;
  emitCNPJ: string;
  destCNPJ: string;
  vProd: bigint;
  vICMS: bigint;
  vST: bigint;
  vIPI: bigint;
  vNF: bigint;
  chNFe: string;
  items: Array<{
    xProd: string;
    CFOP: string;
    vProd: bigint;
    uCom: string;
    qCom: number;
  }>;
}

/**
 * Parser Robusto para NF-e v4.00 (SDD v6.0)
 * Extrai metadados fiscais e normaliza valores para centavos (BigInt)
 */
export function parseNFeXML(xmlContent: string): NFeMetadata {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    // Desativamos parsing automático de números para evitar notação científica em IDs (CNPJ/Chave)
    parseTagValue: false, 
  });
  
  const jsonObj = parser.parse(xmlContent);
  const nfe = jsonObj.nfeProc?.NFe?.infNFe || jsonObj.NFe?.infNFe;
  const prot = jsonObj.nfeProc?.protNFe?.infProt;
  
  if (!nfe) {
    throw new Error("Formato de XML de NF-e inválido ou não suportado (infNFe não encontrada).");
  }

  const ide = nfe.ide;
  const emit = nfe.emit;
  const dest = nfe.dest;
  const total = nfe.total.ICMSTot;
  const det = Array.isArray(nfe.det) ? nfe.det : [nfe.det];

  const metadata: NFeMetadata = {
    nNF: ide.nNF?.toString(),
    dhEmi: ide.dhEmi || ide.dEmi,
    emitCNPJ: emit.CNPJ?.toString(),
    destCNPJ: dest.CNPJ?.toString(),
    vProd: toCents(total.vProd),
    vICMS: toCents(total.vICMS),
    vST: toCents(total.vST || "0"),
    vIPI: toCents(total.vIPI || "0"),
    vNF: toCents(total.vNF),
    chNFe: prot?.chNFe?.toString() || nfe["@_Id"]?.replace("NFe", "") || "",
    items: det.map((d: any) => ({
      xProd: d.prod.xProd,
      CFOP: d.prod.CFOP?.toString(),
      vProd: toCents(d.prod.vProd),
      uCom: d.prod.uCom,
      qCom: parseFloat(d.prod.qCom),
    })),
  };

  return metadata;
}

/**
 * @deprecated Use parseNFeXML para compatibilidade com v6.0
 */
export function parseNFe(xmlContent: string) {
  const meta = parseNFeXML(xmlContent);
  return {
    vProd: Number(meta.vProd) / 100,
    cfop: meta.items[0]?.CFOP,
    origem: "",
    ufOrigem: "", 
    ufDestino: "",
    pICMS: 0,
    vICMS: Number(meta.vICMS) / 100,
  };
}
