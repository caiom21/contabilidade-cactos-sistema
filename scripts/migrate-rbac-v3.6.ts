import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Starting RBAC & Multi-tenant migration...");

  // 1. Criar o Tenant Principal
  const tenant = await prisma.tenant.upsert({
    where: { slug: "cactos-contabilidade" },
    update: {},
    create: {
      name: "Cactos Contabilidade",
      slug: "cactos-contabilidade",
    },
  });
  console.log(`✅ Tenant created: ${tenant.name} (${tenant.id})`);

  // 2. Associar todos os usuários ao Tenant e restaurar roles
  // Como o db push resetou a coluna role, todos os usuários estão com o default (USUARIO_COMUM)
  // Vou assumir que o primeiro usuário criado é o MASTER/ADMIN.
  const allUsers = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
  });

  for (let i = 0; i < allUsers.length; i++) {
    const user = allUsers[i];
    let newRole: Role = Role.USUARIO_COMUM;

    // Lógica simples de restauração (exemplo: primeiro usuário é Master)
    if (i === 0) {
      newRole = Role.MASTER;
    } else if (user.email.includes("admin")) {
      newRole = Role.ADMIN;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        tenantId: tenant.id,
        role: newRole,
      },
    });
    console.log(`👤 User ${user.email} updated to Role: ${newRole}`);
  }

  // 3. Associar Clientes e Demandas
  const clients = await prisma.client.updateMany({
    data: { tenantId: tenant.id },
  });
  console.log(`🏢 ${clients.count} clients associated to tenant.`);

  const allSectors = await prisma.sector.findMany();
  for (const sector of allSectors) {
    const slug = sector.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-");
    await prisma.sector.update({
      where: { id: sector.id },
      data: { 
        tenantId: tenant.id,
        slug: `${slug}-${sector.id.substring(0, 4)}`
      },
    });
  }
  console.log(`📁 ${allSectors.length} sectors updated with unique slugs and tenant association.`);

  const demands = await prisma.demand.updateMany({
    data: { tenantId: tenant.id },
  });
  console.log(`📝 ${demands.count} demands associated to tenant.`);

  console.log("🎉 Migration completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Migration failed!");
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
