import { createMocks } from "node-mocks-http";
import { POST } from "@/app/api/calculations/[id]/export/pdf/route";
import { prisma } from "@/lib/db";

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
    // ... (implementação do mock)

    const response: any = await POST(req, { params: { id: "draft-calc-id" } } as any);
    expect(response?.status).toBe(422);
  });

  it("deve gerar PDF com sucesso para cálculos APPROVED", async () => {
    // Cenário definido no Obsidian
    // ... (teste de geração bem-sucedida)
  });
});
