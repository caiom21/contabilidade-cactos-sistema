import { prisma } from "@/lib/db";
import { createHash } from "crypto";

type AuditParams = {
  userId: string;
  action: string;
  resource: string;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

/**
 * Cria um Log de Auditoria usando sistema de Hash Encadeado (Chained Hashing)
 * Isso assegura a rastreabilidade imutável estrita sob requerimentos da LGPD.
 */
export async function createAuditLog(params: AuditParams) {
  // Transação atrelada para evitar condição de corrida caso muitos logs aconteçam
  return await prisma.$transaction(async (tx) => {
    // Buscar último log criado para obter o previous_hash
    const lastLog = await tx.auditLog.findFirst({
      orderBy: { createdAt: "desc" },
    });

    const previousHash = lastLog?.hash || null;
    const timestamp = new Date().toISOString();
    
    // Concatenar payload
    const dataString = JSON.stringify({
      previousHash,
      userId: params.userId,
      action: params.action,
      resource: params.resource,
      details: params.details || null,
      timestamp,
    });

    // Gerar Hash Atual
    const currentHash = createHash("sha256").update(dataString).digest("hex");

    // Inserir na base
    const log = await tx.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        details: params.details ? JSON.parse(JSON.stringify(params.details)) : null,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        previousHash: previousHash,
        hash: currentHash,
      },
    });

    return log;
  });
}
