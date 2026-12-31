export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { ClientSchema } from "@/lib/validators/client";
// prisma import moved inside handler to avoid build errors
import { createAuditLog } from "@/lib/db/audit";

export const POST = withAuth(
  "CREATE",
  "CLIENT",
  async (req, ctx, session) => {
    try {
      const { prisma } = await import("@/lib/db");
      const body = await req.json();
      const validation = ClientSchema.safeParse(body);

      if (!validation.success) {
        return NextResponse.json(
          { error: "Dados inválidos", details: validation.error.format() },
          { status: 400 }
        );
      }

      const { cnpj, nomeRazaoSocial, nomeFantasia, email, telefone, responsibleUserId } = validation.data;

      // Verificar se CNPJ já existe
      const existing = await prisma.client.findUnique({ where: { cnpj } });
      if (existing) {
        return NextResponse.json({ error: "CNPJ já cadastrado" }, { status: 409 });
      }

      const client = await prisma.client.create({
        data: {
          cnpj,
          nomeRazaoSocial,
          nomeFantasia,
          email,
          telefone,
          responsibleUserId,
          tenantId: session.user.tenantId,
        },
      });

      await createAuditLog({
        userId: session.user.id,
        action: "CREATE",
        resource: "CLIENT",
        details: { after: client },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json(client, { status: 201 });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);

export const GET = withAuth(
  "READ",
  "CLIENT",
  async (req, ctx, session) => {
    try {
      const { prisma } = await import("@/lib/db");
      const { getAccessibleClientIds } = await import("@/lib/rbac/portfolio");

      // v5.0 — Multitenancy isolation
      const allowedIds = await getAccessibleClientIds(session.user.id);

      const clients = await prisma.client.findMany({
        where: {
          id: { in: allowedIds },
          isActive: true
        },
        include: { responsibleUser: { select: { id: true, name: true, role: true } } },
      });

      await createAuditLog({
        userId: session.user.id,
        action: "READ",
        resource: "CLIENT",
        details: { query: "List all" },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });

      return NextResponse.json(clients);
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);
