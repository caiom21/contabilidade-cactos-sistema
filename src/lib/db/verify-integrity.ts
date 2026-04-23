import { createHash } from "crypto";

/**
 * Normaliza objetos para serialização JSON determinística.
 * (Copiado do audit.ts para manter independência do algoritmo de hash)
 */
function normalizeForHash(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (Array.isArray(obj)) return obj.map(normalizeForHash);
  
  return Object.keys(obj)
    .sort()
    .reduce((acc: any, key) => {
      acc[key] = normalizeForHash(obj[key]);
      return acc;
    }, {});
}

export async function verifyAuditChain() {
  const { prisma } = await import("@/lib/db");
  
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "asc" },
  });

  const results = {
    total: logs.length,
    valid: 0,
    invalid: 0,
    errors: [] as string[],
  };

  let expectedPreviousHash = "0000000000000000000000000000000000000000000000000000000000000000";

  for (const log of logs) {
    // 1. Verificar se o previousHash bate com o encadeamento
    if (log.previousHash !== expectedPreviousHash) {
      results.invalid++;
      results.errors.push(`Quebra de corrente no log ${log.id}: Esperado prevHash ${expectedPreviousHash.substring(0,8)}, encontrado ${log.previousHash?.substring(0,8) || 'null'}`);
      // Ajustar esperado para tentar continuar a verificação dos próximos
      expectedPreviousHash = log.hash;
      continue;
    }

    // 2. Recalcular o Hash do log atual
    const payload = normalizeForHash({
      previousHash: log.previousHash,
      userId: log.userId,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      details: log.details,
      timestamp: log.createdAt.toISOString(),
    });

    const recalculatedHash = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");

    if (recalculatedHash !== log.hash) {
      results.invalid++;
      results.errors.push(`Hash inválido no log ${log.id}: Conteúdo adulterado ou algoritmo divergente.`);
    } else {
      results.valid++;
    }

    expectedPreviousHash = log.hash;
  }

  return {
    isIntegrityValid: results.invalid === 0,
    stats: results
  };
}
