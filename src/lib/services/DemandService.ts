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
    
    // Controle de acesso multitenant por setor
    if (filters.allowedSectorIds) {
      if (filters.sectorId && !filters.allowedSectorIds.includes(filters.sectorId)) {
        where.sectorId = '00000000-0000-0000-0000-000000000000'; // Força vazio se não tiver permissão
      } else {
        where.sectorId = filters.sectorId || { in: filters.allowedSectorIds };
      }
    } else if (filters.sectorId) {
      where.sectorId = filters.sectorId;
    }

    if (filters.clientId) where.clientId = filters.clientId;
    if (filters.responsibleId) {
      where.responsibles = {
        some: { id: filters.responsibleId },
      };
    }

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
        responsibles: {
          select: { id: true, name: true, email: true },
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
  }) {
    return prisma.demand.create({
      data: {
        description: data.description,
        deadline: data.deadline,
        clientId: data.clientId,
        sectorId: data.sectorId,
        requesterId: data.requesterId,
        observations: data.observations,
        responsibles: {
          connect: data.responsibleIds.map(id => ({ id })),
        },
        history: {
          create: {
            userId: data.requesterId,
            actionType: 'CREATE',
            description: 'Demanda criada',
          },
        },
      },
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
            changes: { oldStatus: demand.status, newStatus: status, notes } as any,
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
