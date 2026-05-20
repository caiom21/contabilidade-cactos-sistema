import { SyncDocumentType, SyncStatus } from "@prisma/client";

/**
 * Technical representation of a tenant's digital certificate.
 */
export interface ITenantCertificate {
  portfolioId: string;
  clientId: string;
  pfxBase64Encrypted: string;
  passphraseEncrypted: string;
  iv: string;
  authTag: string;
}

/**
 * Standardized domain-level fiscal document payload.
 */
export interface IFiscalDocument {
  chaveAcesso: string;
  emitenteCnpj: string;
  destinatarioCnpj: string;
  valorTotalCentavos: bigint;
  xmlContent: string;
  emissaoAt: Date;
}

/**
 * Port (interface) defining repository operations for the collector.
 */
export interface ICollectorRepository {
  fetchActiveTenantsCertificates(): Promise<ITenantCertificate[]>;
  saveSyncLog(log: {
    portfolioId: string;
    documentType: SyncDocumentType;
    status: SyncStatus;
    lastNsuFetched?: string | null;
    errorMessage?: string | null;
  }): Promise<string>;
  updateSyncLog(
    id: string,
    update: {
      status: SyncStatus;
      lastNsuFetched?: string | null;
      documentsCount?: number;
      errorMessage?: string | null;
      retryCount?: number;
    }
  ): Promise<void>;
  upsertFiscalDocuments(portfolioId: string, documents: IFiscalDocument[]): Promise<number>;
  getClientLastNsu(clientId: string): Promise<string>;
  updateClientLastNsu(clientId: string, nsu: string): Promise<void>;
}

/**
 * Port (interface) defining external SEFAZ connection operations.
 */
export interface ISefazGateway {
  fetchDocuments(
    cert: Buffer,
    passphrase: string,
    lastNsu: string
  ): Promise<{
    documents: IFiscalDocument[];
    maxNsu: string;
  }>;
}
