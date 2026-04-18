export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
// prisma import moved inside handlers to avoid build errors
import { createAuditLog } from "@/lib/db/audit";
import { CreateUserSchema } from "@/lib/validators/user.schema";
import { hashPassword } from "@/lib/auth/password";

// GET /api/users — Admin only
export const GET = withAuth("READ", "USER", async (req, _ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
        lastLoginAt: true,
        _count: { select: { clients: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(users);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});

// POST /api/users — Admin only
export const POST = withAuth("CREATE", "USER", async (req, _ctx, session) => {
  try {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Apenas administradores podem criar usuários" }, { status: 403 });
    }
    const body = await req.json();
    const validation = CreateUserSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: validation.error.format() },
        { status: 400 }
      );
    }
    const { name, email, password, role } = validation.data;
    const { prisma } = await import("@/lib/db");
    const exists = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (exists) {
      return NextResponse.json({ error: "E-mail já cadastrado" }, { status: 409 });
    }
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { name, email: email.toLowerCase(), passwordHash, role },
      select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
    });
    await createAuditLog({
      userId: session.user.id,
      action: "CREATE",
      resource: "USER",
      details: { after: { id: user.id, email: user.email, role: user.role } },
      ipAddress: req.headers.get("x-forwarded-for"),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
