/**
 * Portfolio Helper Functions
 * SDD v5.0
 */

/**
 * Retorna os portfólios acessíveis por um usuário (owned + member)
 */
export async function getPortfoliosForUser(userId: string) {
  const { prisma } = await import("@/lib/db");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  // ADMIN vê todos
  if (user?.role === "ADMIN") {
    return prisma.clientPortfolio.findMany({
      where: { isActive: true },
      include: {
        owner: { select: { id: true, name: true } },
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

  // Outros: owned + membro
  return prisma.clientPortfolio.findMany({
    where: {
      isActive: true,
      OR: [
        { ownerUserId: userId },
        { members: { some: { userId } } },
      ],
    },
    include: {
      owner: { select: { id: true, name: true } },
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
    select: { role: true },
  });

  // ADMIN acessa todos
  if (user?.role === "ADMIN") {
    const allClients = await prisma.client.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    return allClients.map((c) => c.id);
  }

  // União: responsável direto + portfólio + permissão direta
  const [directClients, portfolioClients, permissionClients] = await Promise.all([
    // Clientes onde é responsável
    prisma.client.findMany({
      where: { responsibleUserId: userId, isActive: true },
      select: { id: true },
    }),
    // Clientes em portfólios do usuário
    prisma.clientPortfolioAssignment.findMany({
      where: {
        portfolio: {
          isActive: true,
          OR: [
            { ownerUserId: userId },
            { members: { some: { userId } } },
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
    ...directClients.map((c) => c.id),
    ...portfolioClients.map((c) => c.clientId),
    ...permissionClients.map((p) => p.resourceId),
  ]);

  return Array.from(allIds);
}
