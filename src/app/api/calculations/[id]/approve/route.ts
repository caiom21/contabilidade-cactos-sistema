export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { decimalToNumber } from "@/lib/calculations/tax-engine";

// POST /api/calculations/[id]/approve
export const POST = withAuth("APPROVE", "CALCULATION", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    const { prisma } = await import("@/lib/db");

    const calc = await prisma.calculationSheet.findUnique({
      where: { id: id as string },
      select: { id: true, status: true, clientId: true, baseValue: true, calculatedTax: true },
    });

    if (!calc) {
      return NextResponse.json({ error: "Cálculo não encontrado" }, { status: 404 });
    }

    if (calc.status !== "DRAFT") {
      return NextResponse.json(
        { error: `Cálculo não pode ser aprovado: status atual é ${calc.status}` },
        { status: 422 }
      );
    }

    const approved = await prisma.calculationSheet.update({
      where: { id: id as string },
      data: {
        status: "APPROVED",
        approvedById: session.user.id,
        approvedAt: new Date(),
      },
      include: {
        client: { select: { id: true, nomeRazaoSocial: true } },
        taxRuleVersion: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "APPROVE",
      resource: "CALCULATION",
      details: {
        id: approved.id,
        clientId: approved.clientId,
        baseValue: decimalToNumber(approved.baseValue),
        calculatedTax: decimalToNumber(approved.calculatedTax),
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(approved);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
