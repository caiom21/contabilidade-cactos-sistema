import { PrismaClient, Role, PortfolioPermissionLevel } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 LIMPEZA TOTAL — Resetando banco para padrões oficiais SDD v1...");
  
  // Limpeza profunda em ordem de dependência
  await prisma.auditLog.deleteMany();
  await prisma.userPermission.deleteMany();
  await prisma.clientPortfolioAssignment.deleteMany();
  await prisma.portfolioMember.deleteMany();
  await prisma.xmlParseJob.deleteMany();
  await prisma.document.deleteMany();
  await prisma.calculationSheet.deleteMany();
  await prisma.client.deleteMany();
  await prisma.clientPortfolio.deleteMany();
  await prisma.taxRuleVersion.deleteMany();
  await prisma.documentCategory.deleteMany();
  await prisma.user.deleteMany();

  console.log("🌱 SEMEANDO DADOS IMUTÁVEIS (SDD_Testes_Cactos_v1.md)...");

  // MAPEAMENTO DE UUIDS (Garantindo compatibilidade com @db.Uuid)
  const IDS = {
    ADMIN: "11111111-1111-1111-1111-111111111111",
    LEAD:  "22222222-2222-2222-2222-222222222222",
    CONT:  "33333333-3333-3333-3333-333333333333",
    AUX:   "44444444-4444-4444-4444-444444444444",
    
    CART_VAREJO: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    CART_TECH:   "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    
    CLIENT_ALFA: "c11e4000-aaaa-0001-0000-000000000001",
    CLIENT_BETA: "c11e4000-bbbb-0002-0000-000000000002",
    
    CAT_FISCAL: "f15ca100-0000-0000-0000-000000000001",
    CAT_NFE:    "f15ca100-0000-0000-0000-000000000002"
  };

  // 1. USUÁRIOS OFICIAIS
  const users = [
    {
      id: IDS.ADMIN,
      email: "admin@cactos.com.br",
      name: "Carlos Admin",
      passwordHash: "$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq", // CactosAdmin@2025!
      role: Role.ADMIN,
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP",
    },
    {
      id: IDS.LEAD,
      email: "r.lead@cactos.com.br",
      name: "Roberto Lead",
      passwordHash: "$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy", // CactosLead@2025!
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: IDS.CONT,
      email: "f.cont@cactos.com.br",
      name: "Fernanda Contador",
      passwordHash: "$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC", // CactosCont@2025!
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: IDS.AUX,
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

  // 2. TAXONOMIA
  await prisma.documentCategory.create({
    data: { id: IDS.CAT_FISCAL, code: "FISCAL", name: "Fiscal", level: 1 }
  });
  await prisma.documentCategory.create({
    data: { id: IDS.CAT_NFE, code: "NF.NFE", name: "NF-e", level: 2, parentId: IDS.CAT_FISCAL }
  });

  // 3. CARTEIRAS
  await prisma.clientPortfolio.createMany({
    data: [
      { id: IDS.CART_VAREJO, name: "Carteira Varejo", description: "Segmento varejista", ownerUserId: IDS.ADMIN },
      { id: IDS.CART_TECH, name: "Carteira Tecnologia", description: "Software e Tech", ownerUserId: IDS.ADMIN }
    ]
  });

  // 4. MEMBROS DAS CARTEIRAS
  await prisma.portfolioMember.createMany({
    data: [
      { portfolioId: IDS.CART_VAREJO, userId: IDS.LEAD, permissionLevel: PortfolioPermissionLevel.MANAGE, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_VAREJO, userId: IDS.AUX, permissionLevel: PortfolioPermissionLevel.VIEW, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_TECH, userId: IDS.CONT, permissionLevel: PortfolioPermissionLevel.EDIT, grantedById: IDS.ADMIN },
    ]
  });

  // 5. CLIENTES
  await prisma.client.createMany({
    data: [
      {
        id: IDS.CLIENT_ALFA,
        cnpj: "12345678000100",
        nomeRazaoSocial: "Alfa Comercio Ltda",
        nomeFantasia: "Alfa Varejo",
        email: "contato@alfacomercio.com.br",
        responsibleUserId: IDS.LEAD,
      },
      {
        id: IDS.CLIENT_BETA,
        cnpj: "98765432000199",
        nomeRazaoSocial: "Beta Tech S.A.",
        nomeFantasia: "Beta Software",
        email: "financeiro@betatech.com",
        responsibleUserId: IDS.LEAD,
      }
    ] as any
  });

  // 6. ASSOCIAÇÃO CARTEIRA
  await prisma.clientPortfolioAssignment.createMany({
    data: [
      { clientId: IDS.CLIENT_ALFA, portfolioId: IDS.CART_VAREJO, assignedById: IDS.ADMIN },
      { clientId: IDS.CLIENT_BETA, portfolioId: IDS.CART_TECH, assignedById: IDS.ADMIN }
    ]
  });

  console.log("✅ BANCO DE DADOS RESTAURADO COM UUIDS VÁLIDOS.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
