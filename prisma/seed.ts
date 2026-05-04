import { PrismaClient, Role, PortfolioPermissionLevel } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
};

async function main() {
  console.log("🧹 LIMPEZA TOTAL — Resetando banco para padrões oficiais SDD v1...");
  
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

  console.log("🌱 SEMEANDO DADOS IMUTÁVEIS COM MFA ATIVO PARA TODOS...");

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

  const passwordHashes = {
    admin: await argon2.hash("CactosAdmin@2025!", ARGON_OPTIONS),
    lead: await argon2.hash("CactosLead@2025!", ARGON_OPTIONS),
    cont: await argon2.hash("CactosCont@2025!", ARGON_OPTIONS),
    aux: await argon2.hash("CactosAux@2025!", ARGON_OPTIONS),
  };


  const users = [
    { id: IDS.ADMIN, email: "admin@cactos.com.br", name: "Carlos Admin", passwordHash: passwordHashes.admin, role: Role.ADMIN, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXP" },
    { id: IDS.LEAD, email: "r.lead@cactos.com.br", name: "Roberto Lead", passwordHash: passwordHashes.lead, role: Role.ACCOUNTANT, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXQ" },
    { id: IDS.CONT, email: "f.cont@cactos.com.br", name: "Fernanda Contador", passwordHash: passwordHashes.cont, role: Role.ACCOUNTANT, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXR" },
    { id: IDS.AUX, email: "b.aux@cactos.com.br", name: "Bruno Auxiliar", passwordHash: passwordHashes.aux, role: Role.AUXILIARY, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXS" }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  // Taxonomia
  await prisma.documentCategory.create({ data: { id: IDS.CAT_FISCAL, code: "FISCAL", name: "Fiscal", level: 1 } });
  await prisma.documentCategory.create({ data: { id: IDS.CAT_NFE, code: "NF.NFE", name: "NF-e", level: 2, parentId: IDS.CAT_FISCAL } });

  // Carteiras
  await prisma.clientPortfolio.createMany({
    data: [
      { id: IDS.CART_VAREJO, name: "Carteira Varejo", description: "Segmento varejista", ownerUserId: IDS.ADMIN },
      { id: IDS.CART_TECH, name: "Carteira Tecnologia", description: "Software e Tech", ownerUserId: IDS.ADMIN }
    ]
  });

  // Membros
  await prisma.portfolioMember.createMany({
    data: [
      { portfolioId: IDS.CART_VAREJO, userId: IDS.LEAD, permissionLevel: PortfolioPermissionLevel.MANAGE, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_VAREJO, userId: IDS.AUX, permissionLevel: PortfolioPermissionLevel.VIEW, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_TECH, userId: IDS.CONT, permissionLevel: PortfolioPermissionLevel.EDIT, grantedById: IDS.ADMIN },
    ]
  });

  // Clientes
  await prisma.client.createMany({
    data: [
      { id: IDS.CLIENT_ALFA, cnpj: "12345678000100", nomeRazaoSocial: "Alfa Comercio Ltda", nomeFantasia: "Alfa Varejo", email: "contato@alfacomercio.com.br", responsibleUserId: IDS.LEAD },
      { id: IDS.CLIENT_BETA, cnpj: "98765432000199", nomeRazaoSocial: "Beta Tech S.A.", nomeFantasia: "Beta Software", email: "financeiro@betatech.com", responsibleUserId: IDS.LEAD }
    ] as any
  });

  // Associação
  await prisma.clientPortfolioAssignment.createMany({
    data: [
      { clientId: IDS.CLIENT_ALFA, portfolioId: IDS.CART_VAREJO, assignedById: IDS.ADMIN },
      { clientId: IDS.CLIENT_BETA, portfolioId: IDS.CART_TECH, assignedById: IDS.ADMIN }
    ]
  });

  console.log("✅ BANCO DE DADOS RESTAURADO: MFA ATIVADO PARA TODOS COM SUCESSO.");
}

main().then(() => prisma.$disconnect());
