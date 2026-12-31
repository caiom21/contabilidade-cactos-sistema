import { prisma } from '@/lib/db';
import { Role, UserStatus } from '@prisma/client';

export class SectorService {
  /**
   * Cria um novo setor
   */
  static async createSector(name: string, tenantId: string) {
    const slug = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    return prisma.sector.create({
      data: { name, slug, tenantId },
    });
  }

  /**
   * Lista todos os setores com contagem de membros e carteiras
   */
  static async listSectors(tenantId: string) {
    return prisma.sector.findMany({
      where: { tenantId },
      include: {
        _count: {
          select: {
            users: true,
            portfolios: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Adiciona um usuário a um setor
   */
  static async addUserToSector(userId: string, sectorId: string) {
    return prisma.userSector.create({
      data: {
        userId,
        sectorId,
      },
    });
  }

  /**
   * Remove um usuário de um setor
   */
  static async removeUserFromSector(userId: string, sectorId: string) {
    return prisma.userSector.delete({
      where: {
        userId_sectorId: {
          userId,
          sectorId,
        },
      },
    });
  }

  /**
   * Vincula uma carteira a um setor
   */
  static async linkPortfolioToSector(portfolioId: string, sectorId: string) {
    return prisma.clientPortfolio.update({
      where: { id: portfolioId },
      data: { sectorId },
    });
  }

  /**
   * Retorna os membros de um setor
   */
  static async getSectorMembers(sectorId: string) {
    return prisma.userSector.findMany({
      where: { sectorId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
    });
  }
  /**
   * Retorna detalhes de um setor incluindo suas carteiras
   */
  static async getSectorDetails(sectorId: string) {
    return prisma.sector.findUnique({
      where: { id: sectorId },
      include: {
        portfolios: {
          include: {
            owner: {
              select: { name: true }
            },
            _count: {
              select: { clients: true, members: true }
            }
          }
        },
        _count: {
          select: {
            users: true,
            portfolios: true,
          }
        }
      }
    });
  }

  /**
   * Retorna todos os usuários disponíveis no sistema que não estão neste setor (p/ adição)
   */
  static async getAvailableUsersForSector(sectorId: string) {
    return prisma.user.findMany({
      where: {
        sectors: {
          none: { sectorId }
        },
        isActive: true
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });
  }

  /**
   * Adiciona múltiplos usuários a um setor
   */
  static async addMembersToSector(sectorId: string, userIds: string[]) {
    return prisma.userSector.createMany({
      data: userIds.map(userId => ({
        userId,
        sectorId
      })),
      skipDuplicates: true
    });
  }

  /**
   * Remove um membro de um setor
   */
  static async removeMemberFromSector(sectorId: string, userId: string) {
    return prisma.userSector.deleteMany({
      where: {
        sectorId,
        userId
      }
    });
  }

  /**
   * Retorna os membros de um portfólio
   */
  static async getPortfolioMembers(portfolioId: string) {
    return prisma.portfolioMember.findMany({
      where: { portfolioId },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    });
  }

  /**
   * Atualiza os membros de um portfólio (sync)
   */
  static async syncPortfolioMembers(portfolioId: string, userIds: string[]) {
    // 1. Remove membros atuais que não estão na nova lista
    await prisma.portfolioMember.deleteMany({
      where: {
        portfolioId,
        userId: { notIn: userIds }
      }
    });

    // 2. Adiciona novos membros (skip duplicates)
    return prisma.portfolioMember.createMany({
      data: userIds.map(userId => ({
        portfolioId,
        userId,
        permissionLevel: 'VIEW' // Default level
      })),
      skipDuplicates: true
    });
  }

  static async resolveGroupMembers(type: 'SECTOR' | 'PORTFOLIO', id: string) {
    if (type === 'SECTOR') {
      const members = await prisma.userSector.findMany({
        where: { 
          sectorId: id,
          user: { isActive: true }
        },
        select: { userId: true }
      });
      return members.map(m => m.userId);
    } else {
      const portfolio = await prisma.clientPortfolio.findUnique({
        where: { id },
        select: { ownerUserId: true }
      });
      const members = await prisma.portfolioMember.findMany({
        where: { 
          portfolioId: id,
          user: { isActive: true }
        },
        select: { userId: true }
      });
      const userIds = members.map(m => m.userId);
      if (portfolio?.ownerUserId) {
        userIds.push(portfolio.ownerUserId);
      }
      return Array.from(new Set(userIds));
    }
  }
}
