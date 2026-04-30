export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { SystaxIntegrationService } from "@/systax/systax-integration.service";
import { buildSystaxPayload } from "@/systax/build-payload";

/**
 * POST /api/documents/[id]/audit
 * Executa o cálculo da Auditoria Externa via Systax e salva o resultado no banco.
 */
export const POST = withAuth("UPDATE", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    
    // Ler UF selecionada do corpo
    const body = await req.json();
    const uf = body.uf || 'PE';

    // Buscar documento no banco
    const document = await prisma.document.findUnique({
      where: { id: id as string },
      include: {
        client: true,
        supplier: true,
      }
    });

    if (!document) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }

    const extraMetadata = (document.extraMetadata as Record<string, any>) || {};
    
    const valorOperacao = extraMetadata?.totalBaseCalculoIcms 
       ? Number(extraMetadata.totalBaseCalculoIcms) 
       : 1000.00; // Mock fallback
       
    // Valor Destacado (cobrado)
    const valorDestacado = extraMetadata?.totalIcms || "0.00";
    const destacadoCentavos = BigInt(Math.round(parseFloat(valorDestacado) * 100));

    // Montar o Payload da Systax
    const payload = buildSystaxPayload({
      documentId: document.id,
      ncm: extraMetadata.ncm || '00000000', // Mock fallback
      ufOrigem: document.supplier?.uf || 'SP', // Mock fallback
      ufDestino: uf,
      valorOperacao,
      client: document.client,
      supplier: document.supplier,
    });

    // Chamar a Integração
    const result = await SystaxIntegrationService.consultar(payload);
    const calculatedIcms = result.resultado.icmsCalculadoCentavos;
    
    // Calcular Divergência
    const diff = destacadoCentavos - calculatedIcms;
    // Se o valor cobrado for maior que o calculado na Systax, temos divergência (Cobrado a mais)
    // Se cobrou menos, para a Cactos (Auditoria a favor do cliente), não é um alerta crítico mas pode ser erro.
    // Vamos considerar a divergência absoluta.
    const divergenceValue = diff < 0n ? -diff : diff;
    const needsContestation = divergenceValue > 10000n; // > 100 reais

    // Atualiza BD
    await prisma.document.update({
      where: { id: id as string },
      data: {
        selectedUf: uf,
        calculatedIcms: calculatedIcms,
        divergenceValue: divergenceValue,
        needsContestation: needsContestation,
        auditStatus: needsContestation ? 'divergent' : 'ok',
      }
    });

    return NextResponse.json({
      icmsCalculado: calculatedIcms.toString(),
      icmsDestacado: destacadoCentavos.toString(),
      divergenciaCentavos: divergenceValue.toString(),
      needsContestation,
      source: result.source,
      fundamentoLegal: result.resultado.fundamentoLegal,
      erros: result.resultado.erros,
      aliquotaEfetivaAplicada: null // Pode ser derivado da proporção para exibição
    });
  } catch (error: any) {
    console.error("Erro na Auditoria Systax:", error);
    return NextResponse.json({ 
      error: "Falha na auditoria fiscal", 
      details: error.message 
    }, { status: 500 });
  }
});
