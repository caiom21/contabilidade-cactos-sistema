import { expect, it, describe, beforeAll } from '@jest/globals';
import { encryptPayload } from "@/certificates/certificate.service";
import { CollectorSyncService } from "@/domain/collector/CollectorSyncService";
import { ICollectorRepository, ISefazGateway, ITenantCertificate, IFiscalDocument } from "@/domain/collector/types";
import { SyncDocumentType, SyncStatus } from "@prisma/client";

describe("CollectorSyncService Unit Tests", () => {
  const MASTER_KEY = "12345678901234567890123456789012"; // exactly 32 chars
  let mockRepository: jest.Mocked<ICollectorRepository>;
  let mockGateway: jest.Mocked<ISefazGateway>;

  beforeAll(() => {
    process.env.CERTIFICATE_MASTER_KEY = MASTER_KEY;
  });

  it("should successfully decrypt certificate, fetch documents from SEFAZ, and upsert them", async () => {
    // 1. Prepare encrypted cert payloads
    const originalPfx = "pfx-binary-payload-sandbox";
    const originalPassphrase = "pfx-secret-password";

    const encryptedPfx = encryptPayload(Buffer.from(originalPfx, "utf8"));
    const encryptedPassphrase = encryptPayload(originalPassphrase);

    const tenantCert: ITenantCertificate = {
      portfolioId: "portfolio-123",
      clientId: "client-456",
      pfxBase64Encrypted: encryptedPfx,
      passphraseEncrypted: encryptedPassphrase,
      iv: "",
      authTag: "",
    };

    // 2. Mock interfaces
    const mockLogId = "sync-log-uuid";
    const logsTracked: { id: string; status: SyncStatus; maxNsu?: string; count?: number }[] = [];

    mockRepository = {
      fetchActiveTenantsCertificates: jest.fn(),
      saveSyncLog: jest.fn().mockImplementation(async (log) => {
        logsTracked.push({ id: mockLogId, status: log.status });
        return mockLogId;
      }),
      updateSyncLog: jest.fn().mockImplementation(async (id, update) => {
        const found = logsTracked.find((l) => l.id === id);
        if (found) {
          found.status = update.status;
          found.maxNsu = update.lastNsuFetched || undefined;
          found.count = update.documentsCount || undefined;
        }
      }),
      upsertFiscalDocuments: jest.fn().mockResolvedValue(2),
      getClientLastNsu: jest.fn().mockResolvedValue("100"),
      updateClientLastNsu: jest.fn().mockResolvedValue(undefined),
    };

    const mockDocs: IFiscalDocument[] = [
      {
        chaveAcesso: "35260512345678000190550010000001011234567890",
        emitenteCnpj: "12345678000190",
        destinatarioCnpj: "98765432000101",
        valorTotalCentavos: 100000n,
        xmlContent: "<nfeProc/>",
        emissaoAt: new Date(),
      },
      {
        chaveAcesso: "35260512345678000190550010000001021234567890",
        emitenteCnpj: "12345678000190",
        destinatarioCnpj: "98765432000101",
        valorTotalCentavos: 250000n,
        xmlContent: "<nfeProc/>",
        emissaoAt: new Date(),
      },
    ];

    mockGateway = {
      fetchDocuments: jest.fn().mockImplementation(async (certBuf, passphrase, lastNsu) => {
        // Assert that decryption inside domain service yielded the correct values
        expect(certBuf.toString("utf8")).toBe(originalPfx);
        expect(passphrase).toBe(originalPassphrase);
        expect(lastNsu).toBe("100");

        return {
          documents: mockDocs,
          maxNsu: "102",
        };
      }),
    };

    // 3. Run orchestrator
    const syncService = new CollectorSyncService(mockRepository, mockGateway);
    const result = await syncService.syncTenant(tenantCert);

    // 4. Assert E2E behaviors
    expect(result.success).toBe(true);
    expect(result.documentsCount).toBe(2);
    expect(result.lastNsu).toBe("102");

    // Assert that database logged states correctly
    expect(mockRepository.saveSyncLog).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioId: "portfolio-123",
        documentType: SyncDocumentType.NFE,
        status: "PROCESSING",
      })
    );

    expect(mockRepository.updateSyncLog).toHaveBeenCalledWith(
      mockLogId,
      expect.objectContaining({
        status: "SUCCESS",
        lastNsuFetched: "102",
        documentsCount: 2,
      })
    );

    expect(mockRepository.updateClientLastNsu).toHaveBeenCalledWith("client-456", "102");
  });

  it("should gracefully log FAILED state and capture error if SEFAZ connection fails", async () => {
    const tenantCert: ITenantCertificate = {
      portfolioId: "portfolio-123",
      clientId: "client-456",
      pfxBase64Encrypted: encryptPayload("dummy-pfx"),
      passphraseEncrypted: encryptPayload("dummy-pass"),
      iv: "",
      authTag: "",
    };

    mockRepository = {
      fetchActiveTenantsCertificates: jest.fn(),
      saveSyncLog: jest.fn().mockResolvedValue("failed-log-id"),
      updateSyncLog: jest.fn().mockResolvedValue(undefined),
      upsertFiscalDocuments: jest.fn(),
      getClientLastNsu: jest.fn().mockResolvedValue("100"),
      updateClientLastNsu: jest.fn(),
    };

    mockGateway = {
      fetchDocuments: jest.fn().mockRejectedValue(new Error("SEFAZ connection timed out")),
    };

    const syncService = new CollectorSyncService(mockRepository, mockGateway);
    const result = await syncService.syncTenant(tenantCert);

    expect(result.success).toBe(false);
    expect(result.documentsCount).toBe(0);
    expect(result.errorMessage).toBe("SEFAZ connection timed out");

    expect(mockRepository.updateSyncLog).toHaveBeenCalledWith(
      "failed-log-id",
      expect.objectContaining({
        status: "FAILED",
        errorMessage: "SEFAZ connection timed out",
      })
    );
  });
});
