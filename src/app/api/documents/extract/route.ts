import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { xmlParser } from "@/lib/services/xml-parser";
import { prisma } from "@/lib/db";
import { calculateTax, snapshotFormula } from "@/lib/calculations/tax-engine";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { parseNFSeText } from "@/lib/parser/nfse-text-parser";

/**
 * POST /api/documents/extract
 * Recebe o conteúdo do XML e o clientId para simular o cálculo e validar conformidade.
 */
export const POST = withAuth("CREATE", "DOCUMENT", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const { xmlContent, clientId } = body;

    if (!xmlContent || !clientId) {
      return NextResponse.json({ error: "Conteúdo XML e Cliente são obrigatórios" }, { status: 400 });
    }

    // 1. Verificar acesso ao cliente
    const canAccess = await userCanAccessClient(session.user.id, clientId);
    if (!canAccess) {
      return NextResponse.json({ error: "Acesso negado a este cliente" }, { status: 403 });
    }

    // 2. Buscar dados do cliente (CNPJ e Regime)
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { cnpj: true, nomeRazaoSocial: true, extraMetadata: true }
    });

    if (!client) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
    }

    // 3. Parsear XML ou Texto (v6.0 — Motor de Estratégias)
    let xmlData = null;
    if (xmlContent.includes("ChavedeAcessodaNFS-e")) {
      xmlData = parseNFSeText(xmlContent);
    } else {
      xmlData = xmlParser.parse(xmlContent);
    }

    if (!xmlData) {
      return NextResponse.json({ error: "Layout de arquivo não suportado ou dados insuficientes." }, { status: 400 });
    }

    // 4. Validar Conformidade de CNPJ (Fiscal Lock) — Deve ser para este cliente
    const xmlCnpjClean = xmlData.destinatario.cnpj.replace(/\D/g, "");
    const clientCnpjClean = client.cnpj.replace(/\D/g, "");
    const isMismatch = xmlCnpjClean !== clientCnpjClean;

    // 5. Verificar Duplicidade (Access Key)
    const existingDoc = await prisma.document.findUnique({
      where: { accessKey: xmlData.accessKey },
      select: { id: true, fileName: true, client: { select: { nomeRazaoSocial: true } } }
    });

    // 6. Simular Cálculo
    let calculationPreview = null;
    if (!isMismatch) {
      try {
        const ruleCode = identifyRuleCode(xmlData, client);
        const taxRule = await prisma.taxRuleVersion.findFirst({
          where: { ruleCode },
          orderBy: { validFrom: "desc" },
        });

        if (taxRule) {
          const formula = await snapshotFormula(taxRule.id);
          const enrichedFormula = {
            ...formula,
            aliq_inter: ("aliqIcmsRef" in xmlData.financials ? (xmlData.financials as any).aliqIcmsRef : null) || formula.aliq_inter || 12,
            aliq_interna: formula.aliq_interna || 18,
          };
          calculationPreview = calculateTax(xmlData.financials.totalValue, enrichedFormula);
        }
      } catch (calcError) {
        console.warn("Erro ao gerar preview de cálculo:", calcError);
      }
    }

    return NextResponse.json({
      data: {
        ...xmlData,
        // Conversão de BigInt para Number para visualização (prevenindo quebra de JSON)
        financials: {
          totalValue: Number(xmlData.financials.totalValue),
          vProd: Number(xmlData.financials.vProd),
          vIcms: Number(xmlData.financials.vIcms),
          vIss: Number(xmlData.financials.vIss),
          vIpi: Number(xmlData.financials.vIpi),
          bcIcms: Number(xmlData.financials.bcIcms),
          aliqIcms: "aliqIcmsRef" in xmlData.financials ? (xmlData.financials as any).aliqIcmsRef : null,
        },
        items: xmlData.items.map(it => ({
          ...it,
          unitPrice: Number("unitPrice" in it ? (it as any).unitPrice : ("total" in it ? (it as any).total : 0n)),
          vProd: Number("vProd" in it ? (it as any).vProd : ("total" in it ? (it as any).total : 0n)),
          vBc: Number("vBc" in it ? (it as any).vBc : 0n),
          vIcms: Number("vIcms" in it ? (it as any).vIcms : 0n)
        })),
        items_count: xmlData.items.length
      },
      compliance: {
        isMismatch,
        expectedCnpj: client.cnpj,
        receivedCnpj: xmlData.destinatario.cnpj,
        isDuplicate: !!existingDoc,
        duplicateInfo: existingDoc ? {
          fileName: existingDoc.fileName,
          client: existingDoc.client.nomeRazaoSocial,
          id: existingDoc.id
        } : null
      },
      calculationPreview: calculationPreview ? {
        calculatedTax: Number(calculationPreview.calculatedTax),
        ruleName: "ICMS Antecipado (Estimado)"
      } : null
    });

  } catch (error: any) {
    console.error("[EXTRACT_API_ERROR]", error);
    return NextResponse.json({ error: error.message || "Erro ao processar XML" }, { status: 500 });
  }
});

/**
 * Lógica duplicada do sync.ts para o preview (Poderia ser movida para lib/fiscal/matching no futuro)
 */
function identifyRuleCode(xml: any, client: any): string {
  if (xml.type === "NFSe") return "ISS_GENERICO";
  const firstItem = xml.items[0];
  const cfop = firstItem?.cfop || "";
  const difalCfops = ["1551", "1556", "2551", "2556", "3551", "3556"];
  if (difalCfops.includes(cfop)) return "ICMS_DIFAL";
  if (cfop.startsWith("2") || cfop.startsWith("3")) {
    const regime = client.extraMetadata?.regime || "NORMAL";
    if (regime === "SN" || regime === "SIMPLES") return "ICMS_ANTECIPADO_SN";
    if (cfop.startsWith("24") || cfop.startsWith("14")) return "ICMS_ST_FRONTEIRA";
    return "ICMS_ANTECIPADO_NORMAL";
  }
  return "ICMS_ANTECIPADO_NORMAL";
}
