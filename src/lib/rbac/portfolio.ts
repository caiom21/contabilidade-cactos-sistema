/**
 * Portfolio Helper Functions
 * SDD v11.2 — Refactored for Sector-based access
 */

/**
 * Retorna os portfólios acessíveis por um usuário (owned + member + sector)
 */
export async function getPortfoliosForUser(userId: string) {
  const { prisma } = await import("@/lib/db");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, sectors: { select: { sectorId: true } } },
  });

  if (!user) return [];

  // MASTER e ADMIN vêem todos os portfólios do Tenant
  if (user.role === "MASTER" || user.role === "ADMIN") {
    return prisma.clientPortfolio.findMany({
      where: { isActive: true },
      include: {
        owner: { select: { id: true, name: true } },
        sector: { select: { id: true, name: true } },
        members: {
          include: { user: { select: { id: true, name: true, role: true } } },
        },
        clients: {
          include: { client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } } },
        },
        _count: { select: { clients: true, members: true } },
      },
      orderBy: { name: "asc" },
    });
  }

  const userSectorIds = user.sectors.map(s => s.sectorId);

  // Outros: owned + membro + setor
  return prisma.clientPortfolio.findMany({
    where: {
      isActive: true,
      OR: [
        { ownerUserId: userId },
        { members: { some: { userId } } },
        { sectorId: { in: userSectorIds } },
      ],
    },
    include: {
      owner: { select: { id: true, name: true } },
      sector: { select: { id: true, name: true } },
      members: {
        include: { user: { select: { id: true, name: true, role: true } } },
      },
      clients: {
        include: { client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } } },
      },
      _count: { select: { clients: true, members: true } },
    },
    orderBy: { name: "asc" },
  });
}

/**
 * Retorna os IDs de clientes acessíveis via portfólio para um usuário
 */
export async function getAccessibleClientIds(userId: string): Promise<string[]> {
  const { prisma } = await import("@/lib/db");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, sectors: { select: { sectorId: true } } },
  });

  if (!user) return [];

  // MASTER e ADMIN acessam todos os clientes do Tenant
  if (user.role === "MASTER" || user.role === "ADMIN") {
    const allClients = await prisma.client.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    return allClients.map((c: any) => c.id);
  }

  const userSectorIds = user.sectors.map(s => s.sectorId);

  // União: responsável direto + portfólio (direto ou via setor) + permissão direta
  const [directClients, portfolioClients, permissionClients] = await Promise.all([
    // Clientes onde é responsável direto
    prisma.client.findMany({
      where: { responsibleUserId: userId, isActive: true },
      select: { id: true },
    }),
    // Clientes em portfólios do usuário (incluindo acesso via setor)
    prisma.clientPortfolioAssignment.findMany({
      where: {
        portfolio: {
          isActive: true,
          OR: [
            { ownerUserId: userId },
            { members: { some: { userId } } },
            { sectorId: { in: userSectorIds } },
          ],
        },
      },
      select: { clientId: true },
    }),
    // Clientes com permissão direta
    prisma.userPermission.findMany({
      where: {
        userId,
        resourceType: "CLIENT",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { resourceId: true },
    }),
  ]);

  const allIds = new Set([
    ...directClients.map((c: { id: string }) => c.id),
    ...portfolioClients.map((c: { clientId: string }) => c.clientId),
    ...permissionClients.map((p: { resourceId: string }) => p.resourceId),
  ]);

  return Array.from(allIds);
}

/**
 * Verifica se o usuário é o responsável (LEAD) por um cliente específico
 */
export async function userIsLeadForClient(userId: string, clientId: string): Promise<boolean> {
  const { prisma } = await import("@/lib/db");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, sectors: { select: { sectorId: true } } },
  });

  if (!user) return false;
  if (user.role === "MASTER" || user.role === "ADMIN") return true;

  const userSectorIds = user.sectors.map(s => s.sectorId);

  // Verificar se o usuário é o proprietário, membro gestor de um portfólio 
  // OU se o portfólio pertence a um setor onde o usuário é MANAGER (v11.2 logic)
  const leadMatch = await prisma.clientPortfolio.findFirst({
    where: {
      isActive: true,
      clients: { some: { clientId } },
      OR: [
        { ownerUserId: userId },
        { members: { some: { userId, permissionLevel: { in: ["MANAGE"] } } } },
        // Se o usuário for MANAGER global e o portfólio estiver no setor dele
        { 
          sectorId: { in: userSectorIds },
          owner: { id: user.role === "MANAGER" ? userId : undefined } // Simplificação para o MVP
        }
      ]
    }
  });

  return !!leadMatch;
}
