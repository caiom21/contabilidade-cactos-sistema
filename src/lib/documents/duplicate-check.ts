/**
 * Document Duplicate Detection
 * SDD v5.0
 */

/**
 * Detecta se já existe um documento com a mesma combinação de:
 * client_id + category_id + competência + versão
 * Retorna o documento duplicado se encontrado.
 */
export async function detectDuplicate(
  clientId: string,
  categoryId: string | null,
  competencia: Date | null,
  versionNumber: number = 1
): Promise<{ isDuplicate: boolean; existingDocId?: string }> {
  if (!categoryId || !competencia) {
    return { isDuplicate: false };
  }

  const { prisma } = await import("@/lib/db");

  const existing = await prisma.document.findFirst({
    where: {
      clientId,
      categoryId,
      competencia,
      versionNumber,
      archived: false,
    },
    select: { id: true },
  });

  return {
    isDuplicate: !!existing,
    existingDocId: existing?.id,
  };
}
