import "dotenv/config";
import { PrismaClient, UserRole, PortfolioPermissionLevel, CalculationStatus, DocumentStatus, DocumentType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Limpando banco de dados...");
  
  // Deletar em ordem inversa de dependência
  await prisma.document.deleteMany();
  await prisma.documentCategory.deleteMany();
  await prisma.calculationSheet.deleteMany();
  await prisma.clientPortfolioAssignment.deleteMany();
  await prisma.client.deleteMany();
  await prisma.portfolioMember.deleteMany();
  await prisma.clientPortfolio.deleteMany();
  await prisma.taxRuleVersion.deleteMany();
  await prisma.userSector.deleteMany();
  await prisma.sector.deleteMany();
  await prisma.user.deleteMany();

  console.log("🌱 Semeando dados oficiais da documentação (v11.2)...");

  // 1. USUÁRIOS (Normalizando MFA para FALSE para facilitar o acesso inicial)
  const users = [
    {
      id: "00000000-0000-4000-a000-000000000001",
      email: "admin@cactos.com.br",
      name: "Administrador Cactos",
      passwordHash: "$2a$10$r9m0L.m8GzM08i3D9M6YMe6oD.ZqR/7.V9zG.e1.V9k7.v1.V9k7.", // admin123
      role: UserRole.ADMIN,
      mfaEnabled: false, 
    },
    {
      id: "00000000-0000-4000-a000-000000000002",
      email: "carlos.admin@cactos.com.br",
      name: "Carlos Admin",
      passwordHash: "$2a$10$r9m0L.m8GzM08i3D9M6YMe6oD.ZqR/7.V9zG.e1.V9k7.v1.V9k7.", // admin123
      role: UserRole.ADMIN,
      mfaEnabled: false,
    },
    {
      id: "00000000-0000-4000-a000-000000000003",
      email: "contador@cactos.com.br",
      name: "Gerente Teste",
      passwordHash: "$2a$10$r9m0L.m8GzM08i3D9M6YMe6oD.ZqR/7.V9zG.e1.V9k7.v1.V9k7.", // admin123
      role: UserRole.MANAGER,
      mfaEnabled: false,
    }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  console.log("✅ Usuários semeados e MFA normalizado.");
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
