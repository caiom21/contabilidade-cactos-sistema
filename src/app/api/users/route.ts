export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { CreateUserSchema } from "@/lib/validators/user.schema";
import { hashPassword } from "@/lib/auth/password";
import { createAuditLog } from "@/lib/db/audit";

// GET /api/users
export const GET = withAuth("READ", "USER", async (req, ctx, _session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const isAdmin = _session.user.role === "ADMIN" || _session.user.role === ("admin" as any); // Double check case sensitivity if needed, but normally it's uppercase ADMIN

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        mfaSecret: isAdmin, // Only include if admin
        lastLoginAt: true,
        createdAt: true,
      },
    });
    return NextResponse.json(users);
  } catch (error) {
    console.error("[GET_USERS_API]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/users
export const POST = withAuth("CREATE", "USER", async (req, ctx, session) => {
  try {
    const body = await req.json();
    const validation = CreateUserSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }

    const { email, name, password, role } = validation.data;
    const { prisma } = await import("@/lib/db");

    // Check if email exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "E-mail já cadastrado" }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "USER",
      details: { newUserId: user.id, email: user.email },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    console.error("[POST_USERS_API]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
