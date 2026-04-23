export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { CreateCalculationSchema } from "@/lib/validators/calculation.schema";
import { calculateTax, snapshotFormula } from "@/lib/calculations/tax-engine";
import { userCanAccessClient } from "@/lib/rbac/access-control";
import { toCents, centsToNumber } from "@/lib/utils/money";

// GET /api/calculations
export const GET = withAuth("READ", "CALCULATION", async (req, _ctx, session) => {
  try {
    const url = new URL(req.url);
    const clientId = url.searchParams.get("clientId");
    const status = url.searchParams.get("status") as "DRAFT" | "APPROVED" | "CANCELLED" | null;
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));

    const { prisma } = await import("@/lib/db");

    const where = {
      ...(clientId && { clientId }),
      ...(status && { status }),
    };

    const [calculations, total] = await Promise.all([
      prisma.calculationSheet.findMany({
        where,
        include: {
          client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } },
          taxRuleVersion: { select: { id: true, ruleCode: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          approvedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.calculationSheet.count({ where }),
    ]);

    return NextResponse.json({
      data: calculations,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/calculations
export const POST = withAuth("CREATE", "CALCULATION", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const validation = CreateCalculationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    // Verificar acesso ao cliente
    const canAccess = await userCanAccessClient(session.user.id, validation.data.clientId);
    if (!canAccess) {
      return NextResponse.json({ error: "Acesso negado a este cliente" }, { status: 403 });
    }

    // Snapshot da fórmula
    const formula = await snapshotFormula(validation.data.taxRuleVersionId);

    // Calcular imposto
    const result = calculateTax(validation.data.baseValue, formula);

    const { prisma } = await import("@/lib/db");
    const calculation = await prisma.calculationSheet.create({
      data: {
        clientId: validation.data.clientId,
        competencia: validation.data.competencia,
        taxRuleVersionId: validation.data.taxRuleVersionId,
        baseValue: toCents(validation.data.baseValue),
        calculatedTax: result.calculatedTax,
        appliedFormula: { 
          ...result.appliedFormula, 
          breakdown: Object.fromEntries(
            Object.entries(result.breakdown).map(([k, v]) => [k, v.toString()])
          ) 
        },
        notes: validation.data.notes,
        createdById: session.user.id,
        status: "DRAFT",
      },
      include: {
        client: { select: { id: true, nomeRazaoSocial: true } },
        taxRuleVersion: { select: { id: true, name: true } },
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "CALCULATION",
      details: {
        id: calculation.id,
        clientId: calculation.clientId,
        baseValue: centsToNumber(calculation.baseValue),
        calculatedTax: centsToNumber(calculation.calculatedTax),
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(calculation, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
