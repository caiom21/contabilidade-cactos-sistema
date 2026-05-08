import { prisma } from "@/lib/db";
import { downloadDocument } from "@/lib/storage";
import { xmlParser, ExtractedXMLEntity } from "@/lib/services/xml-parser";
import { calculateTax, snapshotFormula } from "@/lib/calculations/tax-engine";
import { toCents, fromCents } from "@/lib/utils/money";

/**
 * Sincroniza um documento XML de NF-e/NFSe com o motor de cálculo v6.0.
 */
export async function syncDocumentCalculation(documentId: string, userId: string) {
  // 1. Buscar documento
  const doc = await prisma.document.findUniqueOrThrow({
    where: { id: documentId },
    include: { client: true },
  });

  if (!doc.fileName.toLowerCase().endsWith(".xml")) {
    throw new Error("O documento deve ser um XML fiscal.");
  }

  // 2. Baixar e Parsear XML usando o motor unificado
  const xmlBuffer = await downloadDocument(doc.storagePath);
  const xmlData = xmlParser.parse(xmlBuffer.toString("utf-8"));

  // 3. Identificar Regra (Matching Logic)
  const ruleCode = identifyRuleCode(xmlData, doc.client);
  
  // Buscar a versão mais recente da regra
  const taxRule = await prisma.taxRuleVersion.findFirstOrThrow({
    where: { ruleCode },
    orderBy: { validFrom: "desc" },
  });

  // 4. Executar Cálculo
  const formula = await snapshotFormula(taxRule.id);
  
  // Enriquecer formula com dados capturados do XML
  const enrichedFormula = {
    ...formula,
    aliq_inter: xmlData.financials.aliqIcmsRef || formula.aliq_inter || 12,
    aliq_interna: formula.aliq_interna || 18,
  };

  // vProd do XML (em centavos convertido do XMLParser)
  const baseValueCents = xmlData.financials.totalValue;

  const calcResult = calculateTax(baseValueCents, enrichedFormula);

  // 5. Persistir CalculationSheet (Status DRAFT)
  const calculationSheet = await prisma.calculationSheet.create({
    data: {
      clientId: doc.clientId,
      competencia: doc.competencia || new Date(),
      taxRuleVersionId: taxRule.id,
      baseValue: baseValueCents,
      calculatedTax: calcResult.calculatedTax,
      appliedFormula: {
        ...calcResult.appliedFormula,
        xml_metadata: {
          access_key: xmlData.accessKey,
          type: xmlData.type,
          emitente_uf: xmlData.emitente.uf,
          dest_uf: xmlData.destinatario.uf,
          bc_icms: xmlData.financials.bcIcms.toString(),
          cfop_principal: xmlData.items[0]?.cfop,
        }
      },
      status: "DRAFT",
      notes: `Automação v6.0: ${xmlData.type} ${xmlData.accessKey}. CFOP: ${xmlData.items[0]?.cfop}.`,
      createdById: userId,
    }
  });

  // 6. Atualizar documento com metadados de sincronização, Chave de Acesso e Campos de Primeira Linha
  await prisma.document.update({
    where: { id: documentId },
    data: {
      tpNF:          xmlData.tpNF,
      totalValue:    xmlData.financials.totalValue,
      vIcms:         xmlData.financials.vIcms,
      vIpi:          xmlData.financials.vIpi,
      bcIcms:        xmlData.financials.bcIcms,
      vIcmsSt:       xmlData.financials.vIcmsSt,
      vOutro:        xmlData.financials.vOutro,
      accessKey:     xmlData.accessKey,
      extraMetadata: {
        ...(doc.extraMetadata as any || {}),
        // Flat keys for TaxEngine fallback
        valor_mercadoria_centavos: xmlData.financials.vProd,
        icms_origem_centavos:      xmlData.financials.vIcms,
        calculationId:             calculationSheet.id,
        syncStatus:                "SUCCESS",
        syncedAt:                  new Date().toISOString(),
        xmlType:                   xmlData.type
      },
      status: "CONCLUIDO"
    }
  });

  return calculationSheet;
}

/**
 * Lógica de Identificação de Regra v6.0 baseada em CFOP, Regime e XML Type.
 */
function identifyRuleCode(xml: ExtractedXMLEntity, client: any): string {
  if (xml.type === "NFSe") return "ISS_GENERICO"; // Fallback se NFSe

  const firstItem = xml.items[0];
  const cfop = firstItem?.cfop || "";
  
  // 1. Ativo Fixo ou Consumo (DIFAL)
  const difalCfops = ["1551", "1556", "2551", "2556", "3551", "3556"];
  if (difalCfops.includes(cfop)) return "ICMS_DIFAL";

  // 2. Interestadual (CFOP 2... ou 3...)
  if (cfop.startsWith("2") || cfop.startsWith("3")) {
    // Regime do Cliente (v6.0)
    const clientData = {
      ...client,
      regime: (client.extraMetadata as any)?.regime || "NORMAL",
    };
    
    if (clientData.regime === "SN" || clientData.regime === "SIMPLES") {
      return "ICMS_ANTECIPADO_SN";
    }

    // CFOP de ST
    if (cfop.startsWith("24") || cfop.startsWith("14")) {
      return "ICMS_ST_FRONTEIRA";
    }

    return "ICMS_ANTECIPADO_NORMAL";
  }

  return "ICMS_ANTECIPADO_NORMAL"; // Fallback
}
