import { PrismaClient, Role, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding test users for RBAC v3.6...");

  const tenant = await prisma.tenant.findFirst({
    where: { slug: "cactos-contabilidade" }
  });

  if (!tenant) {
    throw new Error("Tenant 'cactos-contabilidade' not found. Run migration first.");
  }

  const passwordHash = await bcrypt.hash("Cactos@2026", 12);
  const mfaSecret = "JBSWY3DPEHPK3PXP"; // Chave FMA solicitada

  const roles: Role[] = [
    Role.MASTER,
    Role.ADMIN,
    Role.GERENTE,
    Role.COORDENADOR,
    Role.USUARIO_COMUM,
    Role.ATENDE
  ];

  const createdUsers: any[] = [];

  for (const role of roles) {
    const email = `${role.toLowerCase()}@test.com`;
    
    // Deletar se já existir para garantir seed limpo
    await prisma.user.deleteMany({ where: { email } });

    const user = await prisma.user.create({
      data: {
        email,
        name: `User ${role}`,
        passwordHash,
        role,
        tenantId: tenant.id,
        mfaEnabled: true,
        mfaSecret,
        status: UserStatus.AVAILABLE,
        isActive: true,
      }
    });
    
    createdUsers.push(user);
    console.log(`✅ Created ${role}: ${email}`);
  }

  // Configurar Hierarquia (opcional para testes)
  // Master -> Admin -> Gerente -> Coordenador -> Usuario -> Atende
  for (let i = 1; i < createdUsers.length; i++) {
    await prisma.user.update({
      where: { id: createdUsers[i].id },
      data: { reportsToId: createdUsers[i-1].id }
    });
  }

  console.log("\n🔑 CREDENCIAIS DE TESTE:");
  console.log("------------------------");
  console.log("Senha para todos: Cactos@2026");
  console.log("Chave MFA (Google Authenticator): JBSWY3DPEHPK3PXP");
  console.log("------------------------");
  createdUsers.forEach(u => {
    console.log(`${u.role.padEnd(15)} | ${u.email}`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
