export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { z } from "zod";

const UpdatePortfolioSchema = z.object({
  name: z.string().min(3).max(100).optional(),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  sectorId: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
    .optional()
    .nullable(),
});

// GET /api/portfolios/[id]
export const GET = withAuth("READ", "PORTFOLIO", async (req, ctx, session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id
      );
    if (!isUuid) {
      return NextResponse.json(
        { error: "Identificador inválido (UUID esperado)" },
        { status: 404 }
      );
    }

    const { prisma } = await import("@/lib/db");

    const portfolio = await prisma.clientPortfolio.findUnique({
      where: { id: id as string },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, role: true, email: true } },
          },
        },
        clients: {
          include: {
            client: {
              select: {
                id: true,
                nomeRazaoSocial: true,
                cnpj: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!portfolio || !portfolio.isActive) {
      return NextResponse.json(
        { error: "Carteira não encontrada" },
        { status: 404 }
      );
    }

    // RBAC: Verificação de acesso
    const isAdmin =
      session.user.role === "MASTER" || session.user.role === "ADMIN";
    const isOwner = portfolio.ownerUserId === session.user.id;
    const isMember = portfolio.members.some(
      (m) => m.userId === session.user.id
    );

    if (!isAdmin && !isOwner && !isMember) {
      return NextResponse.json(
        { error: "Acesso negado a esta carteira" },
        { status: 403 }
      );
    }

    return NextResponse.json(portfolio);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
});

// PATCH /api/portfolios/[id] — Editar nome/descrição ou arquivar carteira
export const PATCH = withAuth(
  "UPDATE",
  "PORTFOLIO",
  async (req, ctx, session) => {
    try {
      if (session.user.role !== "ADMIN" && session.user.role !== "MASTER") {
        return NextResponse.json(
          { error: "Apenas administradores podem editar carteiras" },
          { status: 403 }
        );
      }

      const { id } = (await ctx.params) as { id: string };
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(id)) {
        return NextResponse.json(
          { error: "Identificador inválido (UUID esperado)" },
          { status: 400 }
        );
      }

      const body = await req.json();
      const validation = UpdatePortfolioSchema.safeParse(body);
      if (!validation.success) {
        return NextResponse.json(
          { error: "Dados inválidos", details: validation.error.format() },
          { status: 400 }
        );
      }

      const { prisma } = await import("@/lib/db");

      const existing = await prisma.clientPortfolio.findUnique({
        where: { id: id as string },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Carteira não encontrada" },
          { status: 404 }
        );
      }

      const updated = await prisma.clientPortfolio.update({
        where: { id: id as string },
        data: {
          ...(validation.data.name !== undefined && {
            name: validation.data.name,
          }),
          ...(validation.data.description !== undefined && {
            description: validation.data.description,
          }),
          ...(validation.data.isActive !== undefined && {
            isActive: validation.data.isActive,
          }),
          ...(validation.data.sectorId !== undefined && {
            sectorId: validation.data.sectorId,
          }),
        },
      });

      const action = validation.data.isActive === false ? "ARCHIVE" : "UPDATE";
      await createAuditLog({
        userId: session.user.id,
        action,
        resource: "PORTFOLIO",
        details: { portfolioId: id, changes: validation.data },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json(updated);
    } catch (error) {
      console.error("[PATCH /portfolios/[id]]", error);
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);
