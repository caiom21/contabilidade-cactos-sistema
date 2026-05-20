import { prisma } from "@/lib/db";
import { DemandStatus, Prisma } from "@prisma/client";

export class DemandService {
  static async listDemands(filters: {
    status?: DemandStatus;
    sectorId?: string;
    clientId?: string;
    responsibleId?: string;
    searchTerm?: string;
    allowedSectorIds?: string[];
  }) {
    const where: Prisma.DemandWhereInput = {};

    if (filters.status) where.status = filters.status;
    
    // Controle de acesso multitenant por setor e atribuição direta
    if (filters.allowedSectorIds) {
      const sectorCondition = filters.sectorId 
        ? (filters.allowedSectorIds.includes(filters.sectorId) ? filters.sectorId : '00000000-0000-0000-0000-000000000000')
        : { in: filters.allowedSectorIds };

      if (filters.responsibleId) {
        where.OR = [
          { sectorId: sectorCondition },
          { assignees: { some: { userId: filters.responsibleId } } }
        ];
      } else {
        where.sectorId = sectorCondition;
      }
    } else {
      if (filters.sectorId) where.sectorId = filters.sectorId;
      if (filters.responsibleId) {
        where.assignees = {
          some: { userId: filters.responsibleId },
        };
      }
    }

    if (filters.clientId) where.clientId = filters.clientId;

    if (filters.searchTerm) {
      where.OR = [
        { description: { contains: filters.searchTerm, mode: 'insensitive' } },
        { client: { nomeRazaoSocial: { contains: filters.searchTerm, mode: 'insensitive' } } },
      ];
    }

    return prisma.demand.findMany({
      where,
      include: {
        client: true,
        sector: true,
        requester: {
          select: { id: true, name: true, email: true },
        },
        assignees: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            }
          }
        },
        _count: {
          select: { attachments: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async createDemand(data: {
    description: string;
    deadline: Date;
    clientId: string;
    sectorId: string;
    requesterId: string;
    responsibleIds: string[];
    observations?: string;
    tenantId: string;
  }) {
    return prisma.demand.create({
      data: {
        description: data.description,
        deadline: data.deadline,
        clientId: data.clientId,
        sectorId: data.sectorId,
        requesterId: data.requesterId,
        observations: data.observations,
        tenantId: data.tenantId,
        assignees: {
          create: data.responsibleIds.map(userId => ({
            userId,
            assignedById: data.requesterId,
          })),
        },
        history: {
          create: {
            userId: data.requesterId,
            actionType: 'CREATE',
            description: 'Demanda criada e aguardando aceite',
          },
        },
      },
    });
  }

  static async acceptDemand(id: string, userId: string, scheduledConclusion: Date, notes?: string) {
    console.log("DEBUG: AcceptDemand chamado com ID:", id, "UserID:", userId);
    return prisma.$transaction(async (tx) => {
      // 1. Verificar se o usuário é responsável e ainda não aceitou
      const assignment = await tx.demandAssignee.findUnique({
        where: {
          demandId_userId: {
            demandId: id,
            userId: userId
          }
        }
      });

      if (!assignment) throw new Error('Usuário não é responsável por esta demanda');
      if (assignment.acceptedAt) throw new Error('Demanda já aceita por este usuário');

      // 2. Registrar o aceite individual
      await tx.demandAssignee.update({
        where: { id: assignment.id },
        data: {
          acceptedAt: new Date(),
          acceptedById: userId,
          scheduledConclusion,
        }
      });

      // 3. Atualizar status global usando updateMany condicional para evitar race condition (Atomic check-and-update)
      const updatedDemand = await tx.demand.updateMany({
        where: {
          id,
          firstAcceptedAt: null, // Condição atômica: só atualiza se ainda não foi aceita
        },
        data: {
          status: DemandStatus.EM_ANDAMENTO,
          firstAcceptedAt: new Date(),
          firstAcceptedById: userId,
          scheduledConclusion,
        }
      });

      const isFirst = updatedDemand.count > 0;

      // 4. Registrar no histórico
      await tx.demandHistory.create({
        data: {
          demandId: id,
          userId,
          actionType: 'ACCEPTANCE',
          description: `Demanda aceita por ${userId}. Prazo previsto: ${scheduledConclusion.toLocaleString()}`,
          changes: { scheduledConclusion, isFirst } as Prisma.InputJsonValue
        }
      });

      return { isFirst };
    });
  }

  static async updateStatus(id: string, status: DemandStatus, userId: string, notes?: string) {
    const demand = await prisma.demand.findUnique({ where: { id } });
    if (!demand) throw new Error('Demanda não encontrada');

    return prisma.demand.update({
      where: { id },
      data: {
        status,
        completionNotes: notes || null,
        finishedAt: status === DemandStatus.FINALIZADA ? new Date() : null,
        history: {
          create: {
            userId,
            actionType: 'STATUS_CHANGE',
            description: notes 
              ? `Status alterado para ${status} com nota: ${notes}`
              : `Status alterado de ${demand.status} para ${status}`,
            changes: { oldStatus: demand.status, newStatus: status, notes } as Prisma.InputJsonValue,
          },
        },
      },
    });
  }

  static async addAttachment(data: {
    demandId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    storagePath: string;
    uploadedById: string;
  }) {
    return prisma.demandAttachment.create({
      data: {
        demandId: data.demandId,
        fileName: data.fileName,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        storagePath: data.storagePath,
        uploadedById: data.uploadedById,
      },
    });
  }

  static async getAttachments(demandId: string) {
    return prisma.demandAttachment.findMany({
      where: { demandId },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async updateAtrasadas() {
    const now = new Date();
    return prisma.demand.updateMany({
      where: {
        deadline: { lt: now },
        status: { notIn: [DemandStatus.FINALIZADA, DemandStatus.CANCELADA, DemandStatus.ATRASADA] },
      },
      data: {
        status: DemandStatus.ATRASADA,
      },
    });
  }
}
