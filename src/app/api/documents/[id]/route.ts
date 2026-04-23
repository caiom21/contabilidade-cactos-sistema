export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { UpdateDocumentSchema } from "@/lib/validators/document.schema";
import { checkDocumentPermission } from "@/lib/rbac/access-control";

// GET /api/documents/[id]
export const GET = withAuth("READ", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;
    
    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id as string);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    const { prisma } = await import("@/lib/db");

    // v5.0 — Verificar permissão granular
    const canView = await checkDocumentPermission(session.user.id, id as string, "VIEW");
    if (!canView) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const doc = await prisma.document.findUnique({
      where: { id: id as string },
      include: {
        client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } },
        uploadedBy: { select: { id: true, name: true } },
        category: { select: { id: true, code: true, name: true, level: true, requiredMetadata: true } },
      },
    });
    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }
    return NextResponse.json(doc);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// PATCH /api/documents/[id]
export const PATCH = withAuth("UPDATE", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id as string);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    // v5.0 — Verificar permissão granular
    const canUpload = await checkDocumentPermission(session.user.id, id as string, "UPLOAD");
    if (!canUpload) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const body = await req.json();
    const validation = UpdateDocumentSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }
    const { prisma } = await import("@/lib/db");
    const before = await prisma.document.findUnique({ where: { id: id as string } });
    if (!before) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }
    const { categoryId, ...restData } = validation.data;
    const updated = await prisma.document.update({
      where: { id: id as string },
      data: {
        ...(restData as any),
        ...(categoryId !== undefined && {
          category: categoryId ? { connect: { id: categoryId } } : { disconnect: true },
        }),
      },
    });
    await createAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      resource: "DOCUMENT",
      details: { before, after: updated },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// DELETE /api/documents/[id]
export const DELETE = withAuth("DELETE", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const { id } = await ctx.params;

    // v6.0 — Validação de UUID p/ evitar crash no base de dados
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id as string);
    if (!isUuid) {
      return NextResponse.json({ error: "Identificador inválido (UUID esperado)" }, { status: 404 });
    }

    // v5.0 — Verificar permissão granular (DELETE requer ADMIN)
    const canDelete = await checkDocumentPermission(session.user.id, id as string, "DELETE");
    if (!canDelete) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const doc = await prisma.document.findUnique({ where: { id: id as string } });
    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });
    }
    await prisma.document.delete({ where: { id: id as string } });
    await createAuditLog({
      userId: session.user.id,
      action: "DELETE",
      resource: "DOCUMENT",
      details: { before: doc },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
