import type { DocumentStatus, DocumentType, Prisma } from "@prisma/client";

interface BuildDocumentWhereParams {
  accessibleClientIds: string[];
  clientId: string | null;
  archived: boolean;
  search: string;
  categoryId: string | null;
  documentType: DocumentType | null;
  status: DocumentStatus | null;
  portfolioId: string | null;
  dueDateFrom: Date | null;
  dueDateTo: Date | null;
}

export function buildDocumentWhere({
  accessibleClientIds,
  clientId,
  archived,
  search,
  categoryId,
  documentType,
  status,
  portfolioId,
  dueDateFrom,
  dueDateTo,
}: BuildDocumentWhereParams): Prisma.DocumentWhereInput {
  const conditions: Prisma.DocumentWhereInput[] = [];

  if (search) {
    conditions.push({
      OR: [
        { fileName: { contains: search, mode: "insensitive" } },
        { accessKey: { contains: search, mode: "insensitive" } },
        { nfeAccessKey: { contains: search, mode: "insensitive" } },
        { nfseAccessKey: { contains: search, mode: "insensitive" } },
        {
          client: {
            is: {
              OR: [
                { nomeRazaoSocial: { contains: search, mode: "insensitive" } },
                { cnpj: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
        {
          category: {
            is: {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { code: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
      ],
    });
  }

  if (portfolioId) {
    conditions.push({
      client: { is: { portfolioAssignments: { some: { portfolioId } } } },
    });
  }

  const dueDateFilter: Prisma.DateTimeNullableFilter = {};
  if (dueDateFrom) dueDateFilter.gte = dueDateFrom;
  if (dueDateTo) {
    const exclusiveEnd = new Date(dueDateTo);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    dueDateFilter.lt = exclusiveEnd;
  }

  return {
    clientId: clientId
      ? accessibleClientIds.includes(clientId)
        ? clientId
        : { in: [] }
      : { in: accessibleClientIds },
    archived,
    ...(categoryId && { categoryId }),
    ...(documentType && { documentType }),
    ...(status && { status }),
    ...(Object.keys(dueDateFilter).length > 0 && { dueDate: dueDateFilter }),
    ...(conditions.length > 0 && { AND: conditions }),
  };
}
