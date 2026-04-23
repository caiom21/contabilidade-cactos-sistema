export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import { formatMoney } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils/formatters";

// POST /api/calculations/[id]/export/pdf
export const POST = withAuth("READ", "CALCULATION", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const { prisma } = await import("@/lib/db");

    const calc = await prisma.calculationSheet.findUnique({
      where: { id: id as string },
      include: {
        client: true,
        taxRuleVersion: true,
        createdBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
      },
    });

    if (!calc) {
      return NextResponse.json({ error: "Cálculo não encontrado" }, { status: 404 });
    }

    // Critério definido no Obsidian: bloqueio de rascunhos
    if (calc.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Apenas cálculos aprovados podem ser exportados para PDF" },
        { status: 422 }
      );
    }

    // Gerar PDF usando jsPDF
    const doc = new jsPDF() as any;
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(0, 255, 65); // Verde Cactos
    doc.text("CONTABILIDADE CACTOS", 105, 20, { align: "center" });
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Relatório Técnico de Apuração Fiscal", 105, 30, { align: "center" });

    // Client Info
    doc.setDrawColor(200);
    doc.line(20, 35, 190, 35);
    
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Cliente: ${calc.client.nomeRazaoSocial}`, 20, 45);
    doc.text(`CNPJ: ${calc.client.cnpj}`, 20, 52);
    doc.text(`Competência: ${formatDateTime(calc.competencia)}`, 20, 59);

    // Calculation Data
    doc.autoTable({
      startY: 70,
      head: [["Descrição", "Valor"]],
      body: [
        ["Regra Aplicada", calc.taxRuleVersion.name],
        ["Base de Cálculo", formatMoney(calc.baseValue)],
        ["Imposto Calculado", formatMoney(calc.calculatedTax)],
      ],
      theme: "striped",
      headStyles: { fillColor: [0, 255, 65] },
    });

    // Signature Area
    const finalY = (doc as any).lastAutoTable.finalY + 30;
    doc.line(60, finalY, 150, finalY);
    doc.setFontSize(10);
    doc.text("Assinatura Digital (Aprovador)", 105, finalY + 5, { align: "center" });
    doc.setFontSize(12);
    doc.text(calc.approvedBy?.name || "N/A", 105, finalY - 5, { align: "center" });

    // Metadata Footer
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`ID do Cálculo: ${calc.id}`, 20, 280);
    doc.text(`Gerado em: ${new Date().toLocaleString()}`, 20, 285);

    const pdfBuffer = doc.output("arraybuffer");

    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Cactus_Relatorio_${calc.client.cnpj}_${calc.id.slice(0, 4)}.pdf"`,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
