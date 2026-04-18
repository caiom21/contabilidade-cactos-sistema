export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { CreateTaxRuleSchema } from "@/lib/validators/calculation.schema";

// GET /api/tax-rules
export const GET = withAuth("READ", "TAX_RULE", async (req, _ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const rules = await prisma.taxRuleVersion.findMany({
      include: { createdBy: { select: { id: true, name: true } } },
      orderBy: [{ ruleCode: "asc" }, { validFrom: "desc" }],
    });
    return NextResponse.json(rules);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/tax-rules (ADMIN only)
export const POST = withAuth("CREATE", "TAX_RULE", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const validation = CreateTaxRuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/db");
    const rule = await prisma.taxRuleVersion.create({
      data: {
        ruleCode: validation.data.ruleCode,
        name: validation.data.name,
        description: validation.data.description,
        formula: validation.data.formula as object,
        validFrom: validation.data.validFrom,
        validUntil: validation.data.validUntil,
        createdById: session.user.id,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "TAX_RULE",
      details: { id: rule.id, ruleCode: rule.ruleCode, name: rule.name },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(rule, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
