import { ICollectorRepository, ISefazGateway, ITenantCertificate } from "./types";
import { decryptPayload, decryptToString } from "@/certificates/certificate.service";
import { SyncDocumentType } from "@prisma/client";

export class CollectorSyncService {
  constructor(
    private repository: ICollectorRepository,
    private sefazGateway: ISefazGateway
  ) {}

  /**
   * Orchestrates the E2E SEFAZ document collection for a specific tenant certificate.
   */
  async syncTenant(tenantCert: ITenantCertificate): Promise<{
    success: boolean;
    documentsCount: number;
    lastNsu: string;
    errorMessage?: string;
  }> {
    // 1. Create a Sync Log in PROCESSING state
    const logId = await this.repository.saveSyncLog({
      portfolioId: tenantCert.portfolioId,
      documentType: SyncDocumentType.NFE,
      status: "PROCESSING",
    });

    try {
      // 2. Decrypt PFX file and Passphrase in memory using standard utilities
      const certBuffer = decryptPayload(tenantCert.pfxBase64Encrypted);
      const passphrase = decryptToString(tenantCert.passphraseEncrypted);

      // 3. Fetch the last processed NSU for the client
      const lastNsu = await this.repository.getClientLastNsu(tenantCert.clientId);

      // 4. Connect to SEFAZ and retrieve new documents
      const result = await this.sefazGateway.fetchDocuments(certBuffer, passphrase, lastNsu);

      // 5. Upsert newly retrieved documents safely scoped to this portfolio
      const upsertedCount = await this.repository.upsertFiscalDocuments(
        tenantCert.portfolioId,
        result.documents
      );

      // 6. Update client's last NSU tracking in the database
      if (result.maxNsu && result.maxNsu !== "0" && result.maxNsu !== lastNsu) {
        await this.repository.updateClientLastNsu(tenantCert.clientId, result.maxNsu);
      }

      // 7. Complete the Sync Log in SUCCESS state
      await this.repository.updateSyncLog(logId, {
        status: "SUCCESS",
        lastNsuFetched: result.maxNsu,
        documentsCount: upsertedCount,
      });

      return {
        success: true,
        documentsCount: upsertedCount,
        lastNsu: result.maxNsu,
      };
    } catch (err: any) {
      console.error(`[CollectorSyncService] Sync failed for portfolio ${tenantCert.portfolioId}:`, err.message);

      // Mark the Sync Log as FAILED
      await this.repository.updateSyncLog(logId, {
        status: "FAILED",
        errorMessage: err.message,
      });

      return {
        success: false,
        documentsCount: 0,
        lastNsu: "0",
        errorMessage: err.message,
      };
    }
  }
}
