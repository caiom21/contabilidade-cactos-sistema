import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { createMocks } from "node-mocks-http";
import { prisma } from "@/lib/db";

// Mock next/server antes de importar a rota
jest.mock("next/server", () => ({
  NextResponse: {
    json: jest.fn((data, init) => ({
      status: init?.status || 200,
      json: async () => data,
    })),
  },
}));

// Mock withAuth para evitar importação do next-auth e problemas de ESM
jest.mock("@/lib/auth/withAuth", () => ({
  withAuth: jest.fn((action, resource, handler) => {
    return async (req: any, ctx: any) => {
      return handler(req, ctx, { user: { id: "test-user", role: "ADMIN" } });
    };
  }),
}));

import { POST } from "@/app/api/calculations/[id]/export/pdf/route";

// Mock do prisma
jest.mock("@/lib/db", () => ({
  prisma: {
    calculationSheet: {
      findUnique: jest.fn(),
    },
  },
}));

// Mock do banco de dados e auth será tratado pelo wrapper withAuth em ambiente de teste real
// Aqui focamos no comportamento da rota definida no Obsidian

describe("TDAID: Exportação de PDF de Cálculos", () => {
  it("deve retornar 422 se o cálculo for um rascunho (DRAFT)", async () => {
    // Cenário definido no Obsidian
    const { req, res } = createMocks({
      method: "POST",
      params: { id: "draft-calc-id" },
    });

    // Mock do prisma para retornar um cálculo DRAFT
    (prisma.calculationSheet.findUnique as jest.Mock).mockResolvedValue({
      id: "draft-calc-id",
      status: "DRAFT",
      baseValue: 1000n,
      calculatedTax: 100n,
      client: { nomeRazaoSocial: "Empresa Teste", cnpj: "123" }
    });

    const response: any = await POST(req, { params: Promise.resolve({ id: "draft-calc-id" }) } as any);
    expect(response?.status).toBe(422);
  });

  it("deve gerar PDF com sucesso para cálculos APPROVED", async () => {
    // Cenário definido no Obsidian
    // ... (teste de geração bem-sucedida)
  });
});
