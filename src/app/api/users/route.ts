export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { CreateUserSchema } from "@/lib/validators/user.schema";
import { hashPassword } from "@/lib/auth/password";
import { createAuditLog } from "@/lib/db/audit";
import { Role } from "@prisma/client";

// GET /api/users
export const GET = withAuth("READ", "USER", async (req, ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const { role, tenantId, id: actorId } = session.user;

    // Filtro base: SEMPRE isolar por Tenant
    const where: any = { tenantId };

    // Se for GERENTE ou inferior, aplicar filtros hierárquicos adicionais
    if (role === Role.GERENTE) {
      where.OR = [
        { reportsToId: actorId }, // Quem reporta diretamente ao gerente
        { role: { in: [Role.COORDENADOR, Role.USUARIO_COMUM, Role.ATENDE] } } // Papéis inferiores
      ];
    } else if (role !== Role.MASTER && role !== Role.ADMIN) {
      // Outros papéis vêem apenas eles mesmos por padrão (ou nada, dependendo da regra de negócio)
      where.id = actorId;
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        isActive: true,
        mfaEnabled: true,
        mfaSecret: role === Role.MASTER,
        lastLoginAt: true,
        createdAt: true,
        sectors: {
          include: {
            sector: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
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
    const { tenantId, id: creatorId } = session.user;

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
        role: role as Role,
        tenantId, // Injetar tenantId da sessão
        isActive: true,
        createdById: creatorId,
        // Por padrão, se for um Gerente criando, o novo usuário reporta a ele
        reportsToId: session.user.role === Role.GERENTE ? creatorId : null,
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
