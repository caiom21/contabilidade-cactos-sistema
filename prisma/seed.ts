import "dotenv/config";
import { PrismaClient, Role, PortfolioPermissionLevel, CalculationStatus, DocumentStatus, DocumentType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 LIMPEZA TOTAL — Resetando banco para padrões oficiais SDD v1...");
  
  // Limpeza profunda em ordem de dependência
  await prisma.portfolioMember.deleteMany();
  await prisma.clientPortfolioAssignment.deleteMany();
  await prisma.document.deleteMany();
  await prisma.calculationSheet.deleteMany();
  await prisma.client.deleteMany();
  await prisma.clientPortfolio.deleteMany();
  await prisma.taxRuleVersion.deleteMany();
  await prisma.documentCategory.deleteMany();
  await prisma.user.deleteMany();

  console.log("🌱 SEMEANDO DADOS IMUTÁVEIS (SDD_Testes_Cactos_v1.md)...");

  // 1. USUÁRIOS OFICIAIS (§2 do SDD_Testes)
  const users = [
    {
      id: "user-admin-carlos-0001-000000",
      email: "admin@cactos.com.br",
      name: "Carlos Admin",
      passwordHash: "$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq", // CactosAdmin@2025!
      role: Role.ADMIN,
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP", // Chave informada ao usuário
    },
    {
      id: "user-lead-roberto-0002-000000",
      email: "r.lead@cactos.com.br",
      name: "Roberto Lead",
      passwordHash: "$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy", // CactosLead@2025!
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: "user-cont-fernanda-0003-00000",
      email: "f.cont@cactos.com.br",
      name: "Fernanda Contador",
      passwordHash: "$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC", // CactosCont@2025!
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: "user-aux-bruno-000004-0000000",
      email: "b.aux@cactos.com.br",
      name: "Bruno Auxiliar",
      passwordHash: "$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G", // CactosAux@2025!
      role: Role.AUXILIARY,
      mfaEnabled: false,
    }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  // 2. TAXONOMIA (§5 do SDD_Testes)
  await prisma.documentCategory.createMany({
    data: [
      { id: "cat-fiscal-001", code: "FISCAL", name: "Fiscal", level: 1 },
      { id: "cat-nf-nfe-000002", code: "NF.NFE", name: "NF-e", level: 2, parentId: "cat-fiscal-001" },
      { id: "cat-cert-001", code: "CERT", name: "Certidões", level: 1 },
      { id: "cat-cert-cnd-000003", code: "CERT.CND", name: "CND", level: 2, parentId: "cat-cert-001" },
      { id: "cat-trab-001", code: "TRAB", name: "Trabalhista", level: 1 },
      { id: "cat-fiscal-fed-fgts-000001", code: "FISCAL.FED.FGTS", name: "FGTS", level: 2, parentId: "cat-trab-001" },
      { id: "cat-calc-honor-001", code: "CALC.HONOR", name: "Honorários", level: 2, parentId: "cat-fiscal-001" },
    ]
  });

  // 3. CARTEIRAS (§3.2 do SDD_Testes)
  await prisma.clientPortfolio.createMany({
    data: [
      {
        id: "cart-aaaa-0001-varejo-0000000",
        name: "Carteira Varejo",
        description: "Clientes do segmento varejista",
        ownerUserId: "user-admin-carlos-0001-000000",
      },
      {
        id: "cart-bbbb-0001-tech-000000000",
        name: "Carteira Tecnologia",
        description: "Clientes de tecnologia e software",
        ownerUserId: "user-admin-carlos-0001-000000",
      }
    ]
  });

  // 4. MEMBROS DAS CARTEIRAS (§3.1)
  await prisma.portfolioMember.createMany({
    data: [
      { portfolioId: "cart-aaaa-0001-varejo-0000000", userId: "user-lead-roberto-0002-000000", permissionLevel: PortfolioPermissionLevel.MANAGE, grantedById: "user-admin-carlos-0001-000000" },
      { portfolioId: "cart-aaaa-0001-varejo-0000000", userId: "user-aux-bruno-000004-0000000", permissionLevel: PortfolioPermissionLevel.VIEW, grantedById: "user-admin-carlos-0001-000000" },
      { portfolioId: "cart-bbbb-0001-tech-000000000", userId: "user-cont-fernanda-0003-00000", permissionLevel: PortfolioPermissionLevel.EDIT, grantedById: "user-admin-carlos-0001-000000" },
    ]
  });

  // 3. CLIENTES (§3.1)
  await prisma.client.createMany({
    data: [
      {
        id: "client-aaaa-01-alfa-000000000000",
        cnpj: "12345678000100",
        nomeRazaoSocial: "Alfa Comercio Ltda",
        nomeFantasia: "Alfa Varejo",
        email: "contato@alfacomercio.com.br",
        responsibleUserId: "user-lead-roberto-0002-0002-000000",
        status: "ativo"
      },
      {
        id: "client-bbbb-02-beta-000000000000",
        cnpj: "98765432000199",
        nomeRazaoSocial: "Beta Tech S.A.",
        nomeFantasia: "Beta Software",
        email: "financeiro@betatech.com",
        responsibleUserId: "user-lead-roberto-0002-0002-000000",
        status: "ativo"
      }
    ] as any
  });

  // ASSOCIAÇÃO CLIENTE <-> CARTEIRA
  await prisma.clientPortfolioAssignment.createMany({
    data: [
      { clientId: "client-aaaa-01-alfa-000000000000", portfolioId: "cart-aaaa-0001-varejo-0000000", assignedById: "user-admin-carlos-0001-000000" },
      { clientId: "client-bbbb-02-beta-000000000000", portfolioId: "cart-bbbb-0001-tech-000000000", assignedById: "user-admin-carlos-0001-000000" }
    ]
  });

  console.log("✅ BANCO DE DADOS RESTAURADO: Credenciais e MFA sincronizados com SDD v1.");
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
