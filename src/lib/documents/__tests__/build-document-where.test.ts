import { buildDocumentWhere } from "../build-document-where";

const baseFilters = {
  accessibleClientIds: ["client-1"],
  clientId: null,
  archived: false,
  search: "",
  categoryId: null,
  documentType: null,
  status: null,
  portfolioId: null,
  dueDateFrom: null,
  dueDateTo: null,
};

describe("buildDocumentWhere", () => {
  it("combines text search and portfolio without replacing either condition", () => {
    const where = buildDocumentWhere({
      ...baseFilters,
      search: "conta",
      portfolioId: "portfolio-1",
    });

    expect(where.clientId).toEqual({ in: ["client-1"] });
    expect(where.AND).toHaveLength(2);
    expect(where.AND).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          OR: expect.arrayContaining([
            { fileName: { contains: "conta", mode: "insensitive" } },
            {
              client: {
                is: {
                  OR: expect.arrayContaining([
                    { cnpj: { contains: "conta", mode: "insensitive" } },
                  ]),
                },
              },
            },
            {
              category: {
                is: {
                  OR: expect.arrayContaining([
                    { name: { contains: "conta", mode: "insensitive" } },
                  ]),
                },
              },
            },
          ]),
        }),
        {
          client: {
            is: {
              portfolioAssignments: { some: { portfolioId: "portfolio-1" } },
            },
          },
        },
      ])
    );
  });

  it("treats the end date as inclusive while retaining other document filters", () => {
    const where = buildDocumentWhere({
      ...baseFilters,
      categoryId: "category-1",
      dueDateFrom: new Date("2026-03-01T00:00:00.000Z"),
      dueDateTo: new Date("2026-03-31T00:00:00.000Z"),
    });

    expect(where.categoryId).toBe("category-1");
    expect(where.dueDate).toEqual({
      gte: new Date("2026-03-01T00:00:00.000Z"),
      lt: new Date("2026-04-01T00:00:00.000Z"),
    });
  });

  it("uses an empty client set for a requested client outside the accessible scope", () => {
    const where = buildDocumentWhere({
      ...baseFilters,
      clientId: "client-outside-scope",
    });

    expect(where.clientId).toEqual({ in: [] });
  });
});
