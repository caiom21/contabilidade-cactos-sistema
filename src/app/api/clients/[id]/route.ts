export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { ClientSchema } from "@/lib/validators/client";
// prisma import moved inside handlers to avoid build errors
import { createAuditLog } from "@/lib/db/audit";

export const GET = withAuth(
  "READ",
  "CLIENT",
  async (req, ctx, session) => {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    try {
      const { prisma } = await import("@/lib/db");
      const client = await prisma.client.findUnique({
        where: { id },
        include: {
          responsibleUser: { select: { id: true, name: true, role: true } },
          documents: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
              id: true,
              fileName: true,
              documentType: true,
              status: true,
              dueDate: true,
              createdAt: true,
            },
          },
          _count: { select: { documents: true } },
        },
      });
      if (!client) {
        return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
      }
      await createAuditLog({
        userId: session.user.id,
        action: "READ",
        resource: "CLIENT",
        details: { query: `Get client ${id}` },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });
      return NextResponse.json(client);
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);

export const PUT = withAuth(
  "UPDATE",
  "CLIENT",
  async (req, ctx, session) => {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    try {
      const body = await req.json();
      const validation = ClientSchema.safeParse(body);
      if (!validation.success) {
        return NextResponse.json(
          { error: "Dados inválidos", details: validation.error.format() },
          { status: 400 }
        );
      }
      const { prisma } = await import("@/lib/db");
      const client = await prisma.client.findUnique({ where: { id } });
      if (!client) {
        return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
      }
      const role = session.user.role;
      if (role !== "ADMIN" && client.responsibleUserId !== session.user.id) {
        return NextResponse.json(
          { error: "Acesso negado. Você não é o responsável por este cliente." },
          { status: 403 }
        );
      }
      const updated = await prisma.client.update({ where: { id }, data: validation.data });
      await createAuditLog({
        userId: session.user.id,
        action: "UPDATE",
        resource: "CLIENT",
        details: { before: client, after: updated },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });
      return NextResponse.json(updated);
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);

export const DELETE = withAuth(
  "DELETE",
  "CLIENT",
  async (req, ctx, session) => {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    try {
      const { prisma } = await import("@/lib/db");
      const client = await prisma.client.findUnique({ where: { id } });
      if (!client) {
        return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 });
      }
      const role = session.user.role;
      if (role !== "ADMIN" && client.responsibleUserId !== session.user.id) {
        return NextResponse.json(
          { error: "Acesso negado. Apenas o responsável ou Admin pode excluir." },
          { status: 403 }
        );
      }
      // Soft delete — preserves related documents
      const updated = await prisma.client.update({
        where: { id },
        data: { isActive: false },
      });
      await createAuditLog({
        userId: session.user.id,
        action: "DELETE",
        resource: "CLIENT",
        details: { before: client },
        ipAddress: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      });
      return NextResponse.json(updated);
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
);
