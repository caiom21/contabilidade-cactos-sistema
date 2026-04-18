export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { createAuditLog } from "@/lib/db/audit";
import { GrantPermissionSchema } from "@/lib/validators/portfolio.schema";
import { clearPermissionCache } from "@/lib/rbac/access-control";

// GET /api/permissions — Lista permissões (filtráveis por user)
export const GET = withAuth("READ", "PERMISSION", async (req, _ctx, session) => {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");

    const { prisma } = await import("@/lib/db");
    const permissions = await prisma.userPermission.findMany({
      where: userId ? { userId } : {},
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        grantedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(permissions);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/permissions — Conceder permissão (ADMIN only)
export const POST = withAuth("CREATE", "PERMISSION", async (req, _ctx, session) => {
  try {
    const body = await req.json();
    const validation = GrantPermissionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { prisma } = await import("@/lib/db");
    const permission = await prisma.userPermission.upsert({
      where: {
        userId_resourceType_resourceId: {
          userId: validation.data.userId,
          resourceType: validation.data.resourceType,
          resourceId: validation.data.resourceId,
        },
      },
      create: {
        userId: validation.data.userId,
        resourceType: validation.data.resourceType,
        resourceId: validation.data.resourceId,
        actions: validation.data.actions,
        grantedById: session.user.id,
        expiresAt: validation.data.expiresAt,
      },
      update: {
        actions: validation.data.actions,
        grantedById: session.user.id,
        expiresAt: validation.data.expiresAt,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    clearPermissionCache();

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "PERMISSION",
      details: {
        permissionId: permission.id,
        targetUserId: validation.data.userId,
        resourceType: validation.data.resourceType,
        actions: validation.data.actions,
      },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(permission, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// DELETE /api/permissions — Revogar permissão
export const DELETE = withAuth("DELETE", "PERMISSION", async (req, _ctx, session) => {
  try {
    const url = new URL(req.url);
    const permissionId = url.searchParams.get("id");
    if (!permissionId) {
      return NextResponse.json({ error: "ID da permissão é obrigatório" }, { status: 400 });
    }

    const { prisma } = await import("@/lib/db");
    await prisma.userPermission.delete({ where: { id: permissionId } });

    clearPermissionCache();

    await createAuditLog({
      userId: session.user.id,
      action: "DELETE",
      resource: "PERMISSION",
      details: { permissionId },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
