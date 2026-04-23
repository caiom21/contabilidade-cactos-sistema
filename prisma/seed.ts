import "dotenv/config";
import { PrismaClient, Role, PortfolioPermissionLevel, CalculationStatus, DocumentStatus, DocumentType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Limpando banco de dados para normalização v6.0...");
  
  // Limpeza em ordem de dependência
  await prisma.portfolioMember.deleteMany();
  await prisma.clientPortfolioAssignment.deleteMany();
  await prisma.document.deleteMany();
  await prisma.calculationSheet.deleteMany();
  await prisma.client.deleteMany();
  await prisma.clientPortfolio.deleteMany();
  await prisma.taxRuleVersion.deleteMany();
  await prisma.documentCategory.deleteMany();
  await prisma.user.deleteMany();

  console.log("🌱 Semeando dados OFICIAIS (SDD_Testes_v1)...");

  // Hash para 'admin123' (Bcrypt compatível)
  const defaultPasswordHash = "$2b$10$9aIWhY1nscSIy0WO6HchAeookYLkd/qt/DnixxA/Kz3BcefhisW56";

  // 1. USUÁRIOS (Normalizando MFA para FALSE)
  const users = [
    {
      id: "user-admin-carlos-0001-000000",
      email: "admin@cactos.com.br",
      name: "Carlos Admin Official",
      passwordHash: defaultPasswordHash,
      role: Role.ADMIN,
      mfaEnabled: false,
    },
    {
      id: "user-lead-roberto-0002-000000",
      email: "r.lead@cactos.com.br",
      name: "Roberto Lead Official",
      passwordHash: defaultPasswordHash,
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: "user-cont-fernanda-0003-00000",
      email: "f.cont@cactos.com.br",
      name: "Fernanda Contador Official",
      passwordHash: defaultPasswordHash,
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: "user-aux-bruno-000004-0000000",
      email: "b.aux@cactos.com.br",
      name: "Bruno Auxiliar Official",
      passwordHash: defaultPasswordHash,
      role: Role.AUXILIARY,
      mfaEnabled: false,
    }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  // 2. CATEGORIAS DE DOCUMENTOS (Exemplos do SDD)
  await prisma.documentCategory.createMany({
    data: [
      { id: "cat-fiscal-001", code: "FISCAL", name: "Fiscal", level: 1 },
      { id: "cat-fiscal-nfe-001", code: "NF.NFE", name: "NF-e", level: 2, parentId: "cat-fiscal-001" },
      { id: "cat-trab-001", code: "TRAB", name: "Trabalhista", level: 1 },
      { id: "cat-trab-fgts-001", code: "FISCAL.FED.FGTS", name: "FGTS", level: 2, parentId: "cat-trab-001" },
    ]
  });

  // 3. CARTEIRAS
  await prisma.clientPortfolio.create({
    data: {
      id: "port-varejo-001",
      name: "Carteira Varejo (A)",
      ownerUserId: "user-admin-carlos-0001-000000",
      members: {
        create: {
          userId: "user-lead-roberto-0002-000000",
          permissionLevel: PortfolioPermissionLevel.MANAGE,
          grantedById: "user-admin-carlos-0001-000000"
        }
      }
    }
  });

  // 4. CLIENTES
  await prisma.client.create({
    data: {
      id: "clie-aaaa-alfa-0001-00000000",
      cnpj: "11222333000144",
      nomeRazaoSocial: "Empresa Alfa Comércio Ltda",
      email: "contato@alfacomercio.com.br",
      responsibleUserId: "user-lead-roberto-0002-000000"
    }
  });

  console.log("✅ Seed finalizado. MFA desativado para todos os usuários de teste.");
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
