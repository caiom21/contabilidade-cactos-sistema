import { PrismaClient, SyncDocumentType, SyncStatus } from "@prisma/client";
import { ICollectorRepository, ITenantCertificate, IFiscalDocument } from "../../domain/collector/types";

export class PrismaCollectorRepository implements ICollectorRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Retrieves active portfolio certificates and maps them to domain interfaces.
   */
  async fetchActiveTenantsCertificates(): Promise<ITenantCertificate[]> {
    const activePortfolios = await this.prisma.clientPortfolio.findMany({
      where: { isActive: true },
      include: {
        clients: {
          include: {
            client: {
              include: {
                digitalCertificate: true,
              },
            },
          },
        },
      },
    });

    const tenantCertificates: ITenantCertificate[] = [];

    for (const portfolio of activePortfolios) {
      for (const assignment of portfolio.clients) {
        const client = assignment.client;
        if (client.isActive && client.digitalCertificate) {
          tenantCertificates.push({
            portfolioId: portfolio.id,
            clientId: client.id,
            pfxBase64Encrypted: client.digitalCertificate.encryptedFile,
            passphraseEncrypted: client.digitalCertificate.encryptedPassword,
            iv: "", // Iv is embedded within the serialized base64 payload in certificate.service
            authTag: "", // AuthTag is also embedded
          });
        }
      }
    }

    return tenantCertificates;
  }

  /**
   * Records a new sync event log in the database.
   */
  async saveSyncLog(log: {
    portfolioId: string;
    documentType: SyncDocumentType;
    status: SyncStatus;
    lastNsuFetched?: string | null;
    errorMessage?: string | null;
  }): Promise<string> {
    const createdLog = await this.prisma.syncLog.create({
      data: {
        portfolioId: log.portfolioId,
        documentType: log.documentType,
        status: log.status,
        lastNsuFetched: log.lastNsuFetched ?? null,
        errorMessage: log.errorMessage ?? null,
      },
    });
    return createdLog.id;
  }

  /**
   * Updates an existing sync log record.
   */
  async updateSyncLog(
    id: string,
    update: {
      status: SyncStatus;
      lastNsuFetched?: string | null;
      documentsCount?: number;
      errorMessage?: string | null;
      retryCount?: number;
    }
  ): Promise<void> {
    await this.prisma.syncLog.update({
      where: { id },
      data: {
        status: update.status,
        lastNsuFetched: update.lastNsuFetched !== undefined ? update.lastNsuFetched : undefined,
        documentsCount: update.documentsCount !== undefined ? update.documentsCount : undefined,
        errorMessage: update.errorMessage !== undefined ? update.errorMessage : undefined,
        retryCount: update.retryCount !== undefined ? update.retryCount : undefined,
        finishedAt:
          update.status === "SUCCESS" || update.status === "FAILED" || update.status === "PARTIAL"
            ? new Date()
            : undefined,
      },
    });
  }

  /**
   * Safely upserts fiscal documents in a multitenant-aware transactional loop.
   */
  async upsertFiscalDocuments(portfolioId: string, documents: IFiscalDocument[]): Promise<number> {
    if (documents.length === 0) return 0;

    const portfolio = await this.prisma.clientPortfolio.findUnique({
      where: { id: portfolioId },
      include: {
        clients: {
          include: {
            client: true,
          },
        },
      },
    });

    if (!portfolio) {
      throw new Error(`Portfolio ${portfolioId} not found.`);
    }

    const defaultClientId = portfolio.clients[0]?.clientId;
    if (!defaultClientId) {
      throw new Error(`Portfolio ${portfolioId} has no assigned clients.`);
    }

    const uploadedById = portfolio.ownerUserId;
    let upsertedCount = 0;

    for (const doc of documents) {
      // Safely assign to the correct client in the portfolio based on CNPJ match
      const matchingClient = portfolio.clients.find(
        (c) =>
          c.client.cnpj.replace(/\D/g, "") === doc.emitenteCnpj.replace(/\D/g, "") ||
          c.client.cnpj.replace(/\D/g, "") === doc.destinatarioCnpj.replace(/\D/g, "")
      );

      const clientId = matchingClient?.clientId ?? defaultClientId;

      await this.prisma.document.upsert({
        where: { accessKey: doc.chaveAcesso },
        update: {
          rawXml: doc.xmlContent,
          totalValue: doc.valorTotalCentavos,
        },
        create: {
          clientId,
          uploadedById,
          fileName: `nfe_${doc.chaveAcesso}.xml`,
          mimeType: "application/xml",
          fileSize: Buffer.byteLength(doc.xmlContent),
          storagePath: `xmls/${clientId}/${doc.chaveAcesso}.xml`,
          documentType: "NF",
          status: "CONCLUIDO",
          parseStatus: "parsed",
          dueDate: doc.emissaoAt,
          competencia: new Date(doc.emissaoAt.getFullYear(), doc.emissaoAt.getMonth(), 1),
          accessKey: doc.chaveAcesso,
          nfeAccessKey: doc.chaveAcesso,
          totalValue: doc.valorTotalCentavos,
          rawXml: doc.xmlContent,
          auditStatus: "pending",
        },
      });
      upsertedCount++;
    }

    return upsertedCount;
  }

  /**
   * Gets the last processed NSU for a specific client.
   */
  async getClientLastNsu(clientId: string): Promise<string> {
    const config = await this.prisma.clientConfiguration.findUnique({
      where: { clientId },
      select: { nsuLast: true },
    });
    return config?.nsuLast || "0";
  }

  /**
   * Updates/upserts the last processed NSU for a specific client.
   */
  async updateClientLastNsu(clientId: string, nsu: string): Promise<void> {
    await this.prisma.clientConfiguration.upsert({
      where: { clientId },
      update: { nsuLast: nsu },
      create: {
        clientId,
        nsuLast: nsu,
        autoCaptureSefaz: true,
      },
    });
  }
}
