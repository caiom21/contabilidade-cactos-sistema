import "dotenv/config";
import { PrismaClient, Role, PortfolioPermissionLevel, CalculationStatus, DocumentStatus, PermissionResourceType, DocumentType } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

// UUIDs Estáticos para Desenvolvimento
const IDS = {
  users: {
    carlos: "00000000-0000-4000-a000-000000000001",
    roberto: "00000000-0000-4000-a000-000000000002",
    fernanda: "00000000-0000-4000-a000-000000000003",
    bruno: "00000000-0000-4000-a000-000000000004",
  },
  portfolios: {
    varejo: "00000000-0000-4000-b000-000000000001",
    tecnologia: "00000000-0000-4000-b000-000000000002",
  },
  clients: {
    alfa: "00000000-0000-4000-c000-000000000001",
    beta: "00000000-0000-4000-c000-000000000002",
  },
  taxRules: {
    simples2025: "00000000-0000-4000-d000-000000000001",
  },
  calculations: {
    alfa_0325: "00000000-0000-4000-e000-000000000001",
  },
  documents: {
    fgts_alfa: "00000000-0000-4000-f000-000000000001",
    nfe_beta: "00000000-0000-4000-f000-000000000002",
    cnd_alfa: "00000000-0000-4000-f000-000000000003",
  }
};

async function main() {
  console.log("🌱 Iniciando o seed de desenvolvimento v5.0 (UUID Edition)...");

  // 1. USUÁRIOS
  const users = [
    {
      id: IDS.users.carlos,
      email: "carlos.admin@cactos.com.br",
      name: "Carlos Admin",
      passwordHash: "$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq",
      role: Role.ADMIN,
      mfaEnabled: true,
      mfaSecret: "JBSWY3DPEHPK3PXP",
    },
    {
      id: IDS.users.roberto,
      email: "roberto.lead@cactos.com.br",
      name: "Roberto Lead",
      passwordHash: "$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy",
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: IDS.users.fernanda,
      email: "fernanda.cont@cactos.com.br",
      name: "Fernanda Contador",
      passwordHash: "$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC",
      role: Role.ACCOUNTANT,
      mfaEnabled: false,
    },
    {
      id: IDS.users.bruno,
      email: "bruno.aux@cactos.com.br",
      name: "Bruno Auxiliar",
      passwordHash: "$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G",
      role: Role.AUXILIARY,
      mfaEnabled: false,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: user,
      create: user,
    });
  }
  console.log("✅ Usuários semeados.");

  // 2. CARTEIRAS
  const portfolios = [
    {
      id: IDS.portfolios.varejo,
      name: "Carteira Varejo (A)",
      description: "Carteira de clientes do setor de varejo e comércio.",
      ownerUserId: IDS.users.carlos,
    },
    {
      id: IDS.portfolios.tecnologia,
      name: "Carteira Tecnologia (B)",
      description: "Carteira de clientes do setor de tecnologia e serviços digitais.",
      ownerUserId: IDS.users.carlos,
    },
  ];

  for (const port of portfolios) {
    await prisma.clientPortfolio.upsert({
      where: { id: port.id },
      update: port,
      create: port,
    });
  }
  console.log("✅ Carteiras semeadas.");

  // 3. MEMBROS DE CARTEIRA
  const members = [
    {
      portfolioId: IDS.portfolios.varejo,
      userId: IDS.users.roberto,
      permissionLevel: PortfolioPermissionLevel.MANAGE,
      grantedById: IDS.users.carlos,
    },
    {
      portfolioId: IDS.portfolios.tecnologia,
      userId: IDS.users.fernanda,
      permissionLevel: PortfolioPermissionLevel.MANAGE,
      grantedById: IDS.users.carlos,
    },
    {
      portfolioId: IDS.portfolios.varejo,
      userId: IDS.users.bruno,
      permissionLevel: PortfolioPermissionLevel.VIEW,
      grantedById: IDS.users.roberto,
    },
  ];

  for (const member of members) {
    await prisma.portfolioMember.upsert({
      where: {
        portfolioId_userId: {
          portfolioId: member.portfolioId,
          userId: member.userId,
        }
      },
      update: member,
      create: member,
    });
  }
  console.log("✅ Membros de carteiras semeados.");

  // 4. CLIENTES
  const clients = [
    {
      id: IDS.clients.alfa,
      cnpj: "11222333000144",
      nomeRazaoSocial: "Empresa Alfa Comércio Ltda",
      nomeFantasia: "Alfa Comércio",
      email: "contato@alfa.com.br",
      telefone: "11999998888",
      responsibleUserId: IDS.users.roberto,
    },
    {
      id: IDS.clients.beta,
      cnpj: "22333444000155",
      nomeRazaoSocial: "Tech Beta Soluções S/A",
      nomeFantasia: "Tech Beta",
      email: "admin@techbeta.io",
      telefone: "11888887777",
      responsibleUserId: IDS.users.fernanda,
    },
  ];

  for (const client of clients) {
    await prisma.client.upsert({
      where: { id: client.id },
      update: client,
      create: client,
    });

    const pId = client.id === IDS.clients.alfa ? IDS.portfolios.varejo : IDS.portfolios.tecnologia;
    await prisma.clientPortfolioAssignment.upsert({
      where: {
        portfolioId_clientId: {
          clientId: client.id,
          portfolioId: pId,
        },
      },
      update: { assignedById: IDS.users.carlos },
      create: {
        clientId: client.id,
        portfolioId: pId,
        assignedById: IDS.users.carlos,
      },
    });
  }
  console.log("✅ Clientes e associações semeadas.");

  // 5. REGRAS TRIBUTÁRIAS
  const taxRule = await prisma.taxRuleVersion.upsert({
    where: { id: IDS.taxRules.simples2025 },
    update: {},
    create: {
      id: IDS.taxRules.simples2025,
      ruleCode: "SIMPLES_NACIONAL_F2_2025",
      name: "Simples Nacional Faixa 2 (2025)",
      description: "Alíquota para empresas de comércio com faturamento anual entre R$ 180k e R$ 360k.",
      formula: { base_calculation: "fat_mensal", rate_bps: 730, deduction_centavos: 0 },
      validFrom: new Date("2025-01-01"),
      createdById: IDS.users.carlos,
    },
  });
  console.log("✅ Regra tributária semeada.");

  // 6. PLANILHA DE CÁLCULO
  await prisma.calculationSheet.upsert({
    where: { id: IDS.calculations.alfa_0325 },
    update: {},
    create: {
      id: IDS.calculations.alfa_0325,
      clientId: IDS.clients.alfa,
      competencia: new Date("2025-03-01"),
      taxRuleVersionId: taxRule.id,
      baseValue: 10000000,
      calculatedTax: 730000,
      appliedFormula: { aliquota_bps: 730 },
      status: CalculationStatus.DRAFT,
      createdById: IDS.users.fernanda,
    },
  });
  console.log("✅ Planilha de cálculo semeada.");

  // 7. TAXONOMIA (DOCUMENT CATEGORIES)
  // Criar categorias base se não existirem
  const categories = [
    { id: "00000000-0000-4000-1000-000000000001", code: "TRAB", name: "Trabalhista", level: 1 },
    { id: "00000000-0000-4000-1000-000000000002", code: "TRAB.FGTS", name: "FGTS", level: 2, parentId: "00000000-0000-4000-1000-000000000001" },
    { id: "00000000-0000-4000-1000-000000000003", code: "FISCAL", name: "Fiscal", level: 1 },
    { id: "00000000-0000-4000-1000-000000000004", code: "FISCAL.NF", name: "Notas Fiscais", level: 2, parentId: "00000000-0000-4000-1000-000000000003" },
    { id: "00000000-0000-4000-1000-000000000005", code: "CERT", name: "Certidões", level: 1 },
    { id: "00000000-0000-4000-1000-000000000006", code: "CERT.CND", name: "CND", level: 2, parentId: "00000000-0000-4000-1000-000000000005" },
  ];

  for (const cat of categories) {
    await prisma.documentCategory.upsert({
      where: { code: cat.code },
      update: cat,
      create: cat,
    });
  }
  console.log("✅ Taxonomia semeada.");

  const dbCats = await prisma.documentCategory.findMany();
  const getCatId = (c: string) => dbCats.find(x => x.code === c)?.id;

  // 8. DOCUMENTOS
  const documents = [
    {
      id: IDS.documents.fgts_alfa,
      clientId: IDS.clients.alfa,
      uploadedById: IDS.users.roberto,
      categoryId: getCatId("TRAB.FGTS"),
      fileName: "guia_fgts_032025.pdf",
      fileSize: 245760,
      mimeType: "application/pdf",
      storagePath: "alfa/2025/03/fgts.pdf",
      status: DocumentStatus.PENDENTE,
      competencia: new Date("2025-03-01"),
      dueDate: new Date("2025-04-07"),
      documentType: DocumentType.FGTS,
    },
    {
      id: IDS.documents.nfe_beta,
      clientId: IDS.clients.beta,
      uploadedById: IDS.users.fernanda,
      categoryId: getCatId("FISCAL.NF"),
      fileName: "nfe_001.xml",
      fileSize: 51200,
      mimeType: "application/xml",
      storagePath: "beta/2025/03/nfe.xml",
      status: DocumentStatus.CONCLUIDO,
      competencia: new Date("2025-03-01"),
      documentType: DocumentType.NF,
    },
  ];

  for (const doc of documents) {
    await prisma.document.upsert({
      where: { id: doc.id },
      update: doc,
      create: doc,
    });
  }
  console.log("✅ Documentos semeados.");

  console.log("🚀 Seed finalizado com sucesso!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
