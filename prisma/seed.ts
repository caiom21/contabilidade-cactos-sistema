import { PrismaClient, UserRole, UserStatus, PortfolioPermissionLevel } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
};

async function main() {
  console.log("🧹 LIMPEZA TOTAL — Resetando banco para padrões oficiais SDD v11.2...");
  
  // Ordem de deleção para evitar Foreign Key Violations (P2003)
  console.log("   -> Deletando logs e jobs...");
  await prisma.auditLog.deleteMany();
  await prisma.xmlParseJob.deleteMany();
  await prisma.auditJob.deleteMany();
  await prisma.captureJob.deleteMany();
  await prisma.systaxQueryLog.deleteMany();
  
  console.log("   -> Deletando documentos e cálculos...");
  await prisma.calculationSheet.deleteMany();
  await prisma.document.deleteMany();
  await prisma.certificateEvent.deleteMany();
  await prisma.digitalCertificate.deleteMany();
  
  console.log("   -> Deletando associações de clientes...");
  await prisma.clientPortfolioAssignment.deleteMany();
  await prisma.clientTaxBenefit.deleteMany();
  await prisma.clientConfiguration.deleteMany();
  await prisma.client.deleteMany();
  
  console.log("   -> Deletando estrutura de usuários e setores...");
  await prisma.portfolioMember.deleteMany();
  await prisma.clientPortfolio.deleteMany();
  await prisma.userPermission.deleteMany();
  await prisma.userSector.deleteMany();
  await prisma.sector.deleteMany();
  
  console.log("   -> Deletando taxonomia e regras...");
  await prisma.taxRuleVersion.deleteMany();
  await prisma.taxRule.deleteMany();
  await prisma.taxBenefit.deleteMany();
  await prisma.documentCategory.deleteMany();
  await prisma.supplier.deleteMany();
  
  console.log("   -> Deletando usuários...");
  await prisma.user.deleteMany();

  console.log("🌱 SEMEANDO DADOS IMUTÁVEIS — v11.2 Architecture...");

  const IDS = {
    ADMIN: "11111111-1111-1111-1111-111111111111",
    MANAGER:  "22222222-2222-2222-2222-222222222222",
    COLLAB:  "33333333-3333-3333-3333-333333333333",
    REQ:   "44444444-4444-4444-4444-444444444444",
    SECTOR_FISCAL: "55555555-5555-5555-5555-555555555555",
    SECTOR_CONTAB: "66666666-6666-6666-6666-666666666666",
    CART_VAREJO: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    CART_TECH:   "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    CLIENT_ALFA: "c11e4000-aaaa-0001-0000-000000000001",
    CLIENT_BETA: "c11e4000-bbbb-0002-0000-000000000002",
    CAT_FISCAL: "f15ca100-0000-0000-0000-000000000001",
    CAT_NFE:    "f15ca100-0000-0000-0000-000000000002"
  };

  const passwordHashes = {
    admin: await argon2.hash("CactosAdmin@2025!", ARGON_OPTIONS),
    manager: await argon2.hash("CactosManager@2025!", ARGON_OPTIONS),
    collab: await argon2.hash("CactosCollab@2025!", ARGON_OPTIONS),
    req: await argon2.hash("CactosReq@2025!", ARGON_OPTIONS),
  };

  const users = [
    { id: IDS.ADMIN, email: "admin@cactos.com.br", name: "Carlos Admin", passwordHash: passwordHashes.admin, role: UserRole.ADMIN, status: UserStatus.AVAILABLE, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXP" },
    { id: IDS.MANAGER, email: "m.gestor@cactos.com.br", name: "Roberto Gestor", passwordHash: passwordHashes.manager, role: UserRole.MANAGER, status: UserStatus.AVAILABLE, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXQ" },
    { id: IDS.COLLAB, email: "f.colab@cactos.com.br", name: "Fernanda Colaboradora", passwordHash: passwordHashes.collab, role: UserRole.COLLABORATOR, status: UserStatus.BUSY, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXR" },
    { id: IDS.REQ, email: "b.solic@cactos.com.br", name: "Bruno Solicitante", passwordHash: passwordHashes.req, role: UserRole.REQUESTER, status: UserStatus.OFFLINE, mfaEnabled: true, mfaSecret: "JBSWY3DPEHPK3PXS" }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  // Setores
  await prisma.sector.create({ data: { id: IDS.SECTOR_FISCAL, name: "Fiscal", description: "Setor de Obrigações Fiscais" } });
  await prisma.sector.create({ data: { id: IDS.SECTOR_CONTAB, name: "Contábil", description: "Setor de Lançamentos Contábeis" } });

  // Vínculos Setor
  await prisma.userSector.create({ data: { userId: IDS.MANAGER, sectorId: IDS.SECTOR_FISCAL } });
  await prisma.userSector.create({ data: { userId: IDS.COLLAB, sectorId: IDS.SECTOR_FISCAL } });

  // Taxonomia
  await prisma.documentCategory.create({ data: { id: IDS.CAT_FISCAL, code: "FISCAL", name: "Fiscal", level: 1 } });
  await prisma.documentCategory.create({ data: { id: IDS.CAT_NFE, code: "NF.NFE", name: "NF-e", level: 2, parentId: IDS.CAT_FISCAL } });

  // Carteiras (linked to sectors)
  await prisma.clientPortfolio.createMany({
    data: [
      { id: IDS.CART_VAREJO, name: "Carteira Varejo", description: "Segmento varejista", ownerUserId: IDS.ADMIN, sectorId: IDS.SECTOR_FISCAL },
      { id: IDS.CART_TECH, name: "Carteira Tecnologia", description: "Software e Tech", ownerUserId: IDS.ADMIN, sectorId: IDS.SECTOR_FISCAL }
    ]
  });

  // Membros
  await prisma.portfolioMember.createMany({
    data: [
      { portfolioId: IDS.CART_VAREJO, userId: IDS.MANAGER, permissionLevel: PortfolioPermissionLevel.MANAGE, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_VAREJO, userId: IDS.COLLAB, permissionLevel: PortfolioPermissionLevel.VIEW, grantedById: IDS.ADMIN },
      { portfolioId: IDS.CART_TECH, userId: IDS.COLLAB, permissionLevel: PortfolioPermissionLevel.EDIT, grantedById: IDS.ADMIN },
    ]
  });

  // Clientes
  await prisma.client.createMany({
    data: [
      { id: IDS.CLIENT_ALFA, cnpj: "12345678000100", nomeRazaoSocial: "Alfa Comercio Ltda", nomeFantasia: "Alfa Varejo", email: "contato@alfacomercio.com.br", responsibleUserId: IDS.MANAGER },
      { id: IDS.CLIENT_BETA, cnpj: "98765432000199", nomeRazaoSocial: "Beta Tech S.A.", nomeFantasia: "Beta Software", email: "financeiro@betatech.com", responsibleUserId: IDS.MANAGER }
    ] as any
  });

  // Associação
  await prisma.clientPortfolioAssignment.createMany({
    data: [
      { clientId: IDS.CLIENT_ALFA, portfolioId: IDS.CART_VAREJO, assignedById: IDS.ADMIN },
      { clientId: IDS.CLIENT_BETA, portfolioId: IDS.CART_TECH, assignedById: IDS.ADMIN }
    ]
  });

  console.log("✅ BANCO DE DADOS RESTAURADO: v11.2 SEMEADO COM SUCESSO.");
}

main().then(() => prisma.$disconnect());
