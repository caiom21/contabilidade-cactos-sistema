export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
// prisma import moved inside handlers to avoid build errors
import { createAuditLog } from "@/lib/db/audit";
import { UpdateUserSchema } from "@/lib/validators/user.schema";

// GET /api/users/[id]
export const GET = withAuth("READ", "USER", async (req, ctx, _session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    const { prisma } = await import("@/lib/db");
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
        lastLoginAt: true,
        _count: { select: { clients: true, documents: true } },
      },
    });
    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }
    return NextResponse.json(user);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// PATCH /api/users/[id] — Admin only
export const PATCH = withAuth("UPDATE", "USER", async (req, ctx, session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }
    const body = await req.json();
    const validation = UpdateUserSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }
    const { prisma } = await import("@/lib/db");
    const before = await prisma.user.findUnique({ where: { id } });
    if (!before) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }
    const updateData: any = { ...validation.data };

    // Suporte ao Reset de MFA (Somente Admin)
    if (body.resetMfa === true) {
      updateData.mfaEnabled = false;
      updateData.mfaSecret = null;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: { id: true, email: true, name: true, role: true, isActive: true, mfaEnabled: true },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      resource: "USER",
      details: { 
        before: { id: before.id, role: before.role, isActive: before.isActive, mfaEnabled: before.mfaEnabled }, 
        after: updated,
        mfaReset: body.resetMfa === true
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// DELETE /api/users/[id] — Admin soft-deactivate
export const DELETE = withAuth("DELETE", "USER", async (req, ctx, session) => {
  try {
    const { id } = (await ctx.params) as { id: string };

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }
    if (id === session.user.id) {
      return NextResponse.json({ error: "Você não pode desativar sua própria conta" }, { status: 400 });
    }
    const { prisma } = await import("@/lib/db");
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, email: true, isActive: true },
    });
    await createAuditLog({
      userId: session.user.id,
      action: "DELETE",
      resource: "USER",
      details: { before: { id: user.id, email: user.email } },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
