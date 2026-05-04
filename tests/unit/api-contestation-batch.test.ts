import { expect, it, describe, jest, beforeEach } from '@jest/globals';
import { createMocks } from "node-mocks-http";

// 1. Define Mocks FIRST
jest.mock("@/lib/db", () => ({
  prisma: {
    client: { findFirst: jest.fn() },
    contestationDraft: { findMany: jest.fn() },
  },
}));

jest.mock("@/lib/auth/withAuth", () => ({
  withAuth: jest.fn((action, resource, handler) => {
    return async (req: any, ctx: any) => {
      return handler(req, ctx, { user: { id: "test-user-id", role: "ACCOUNTANT" } } as any);
    };
  }),
}));

const mockNextResponseJson = jest.fn((data, init) => ({
  status: init?.status || 200,
  json: async () => data,
  headers: {
    get: (key: string) => (init?.headers as any)?.[key],
  },
}));

jest.mock("next/server", () => ({
  NextResponse: Object.assign(
    jest.fn((body, init) => ({
      status: init?.status || 200,
      body,
      headers: {
        get: (key: string) => (init?.headers as any)?.[key],
      },
    })),
    {
      json: mockNextResponseJson,
    }
  ),
}));

jest.mock("@/lib/db/audit", () => ({
  createAuditLog: jest.fn().mockResolvedValue({}),
}));

jest.mock("@/lib/pdf/ContestationPdfComposer", () => ({
  ContestationPdfComposer: jest.fn().mockImplementation(() => ({
    compose: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
  })),
}));

// 2. Import route AFTER mocks
const { POST } = require("@/app/api/contestation/batch-pdf/route");
const { prisma } = require("@/lib/db");

describe("POST /api/contestation/batch-pdf", () => {
  const clientId = "550e8400-e29b-41d4-a716-446655440000";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createNextRequest = (body: any) => {
    return {
      json: async () => body,
      headers: {
        get: (key: string) => "unknown",
      },
    } as any;
  };

  it("deve retornar 404 se o cliente não for encontrado ou usuário não tiver acesso", async () => {
    (prisma.client.findFirst as jest.Mock).mockResolvedValue(null);

    const req = createNextRequest({ clientId });
    const response: any = await POST(req, {} as any);
    
    expect(response.status).toBe(404);
  });

  it("deve retornar 404 se não houver rascunhos para o cliente", async () => {
    (prisma.client.findFirst as jest.Mock).mockResolvedValue({ id: clientId, nomeRazaoSocial: "Empresa X" });
    (prisma.contestationDraft.findMany as jest.Mock).mockResolvedValue([]);

    const req = createNextRequest({ clientId });
    const response: any = await POST(req, {} as any);
    
    expect(response.status).toBe(404);
  });

  it("deve gerar e retornar o PDF com sucesso", async () => {
    (prisma.client.findFirst as jest.Mock).mockResolvedValue({ id: clientId, nomeRazaoSocial: "Empresa X" });
    (prisma.contestationDraft.findMany as jest.Mock).mockResolvedValue([
      { id: "draft-1", clientId, icmsDestacado: 100n, icmsCorreto: 80n, divergencia: 20n, createdAt: new Date() }
    ]);

    const req = createNextRequest({ clientId });
    const response: any = await POST(req, {} as any);
    
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
  });
});
