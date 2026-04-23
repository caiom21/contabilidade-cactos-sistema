// prisma import moved inside createAuditLog to avoid build errors
import { createHash } from "crypto";
import type { Prisma } from "@prisma/client";

type AuditParams = {
  userId: string;
  action: string;
  resource: string;
  resourceId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

/**
 * Normaliza objetos para serialização JSON determinística, 
 * convertendo BigInts para string para evitar erros e manter consistência no Hash.
 */
function normalizeForHash(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (Array.isArray(obj)) return obj.map(normalizeForHash);
  
  return Object.keys(obj)
    .sort() // Sort keys for deterministic hashing
    .reduce((acc: any, key) => {
      acc[key] = normalizeForHash(obj[key]);
      return acc;
    }, {});
}

export async function createAuditLog(params: AuditParams) {
  const { prisma } = await import("@/lib/db");
  
  return await prisma.$transaction(async (tx) => {
    // v5.0: Lock de Transação Exclusivo para Auditoria (Advisory Lock)
    // 123456789 é um ID arbitrário para o lock de auditoria
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(123456789)`;

    // Buscar último log criado para obter o previous_hash
    const lastLog = await tx.auditLog.findFirst({
      orderBy: { createdAt: "desc" },
      select: { hash: true }
    });

    const previousHash = lastLog?.hash || "0000000000000000000000000000000000000000000000000000000000000000";
    const timestamp = new Date().toISOString();
    
    // Preparar payload normalizado para o Hash
    const payload = normalizeForHash({
      previousHash,
      userId: params.userId,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId || null,
      details: params.details || null,
      timestamp,
    });

    // Gerar Hash Identidade (SHA-256)
    const currentHash = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");

    // Inserir na base
    const log = await tx.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId,
        details: params.details ? JSON.parse(JSON.stringify(params.details, (_, v) => typeof v === 'bigint' ? v.toString() : v)) : null,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        previousHash: previousHash,
        hash: currentHash,
      },
    });

    return log;
  }, {
    timeout: 10000, // Timeout para evitar bloqueios longos
  });
}
