import { createHash } from "crypto";
import { prisma } from "./db";

type AuditParams = {
  userId: string;
  action: "CREATE" | "READ" | "UPDATE" | "DELETE" | "DOWNLOAD" | "LOGIN" | "LOGOUT";
  resource: string;
  details?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function logAudit(params: AuditParams) {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get last log for the chain-hash integrity
      const lastLog = await tx.auditLog.findFirst({
        orderBy: { createdAt: "desc" },
      });

      const previousHash = lastLog?.hash || "0";
      const timestamp = new Date().toISOString();

      // Concatenate data for hashing (Traceability)
      const dataToHash = JSON.stringify({
        previousHash,
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        details: params.details || {},
        timestamp,
      });

      const currentHash = createHash("sha256").update(dataToHash).digest("hex");

      // Save to database
      return await tx.auditLog.create({
        data: {
          userId: params.userId,
          action: params.action,
          resource: params.resource,
          details: params.details || {},
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          previousHash,
          hash: currentHash,
        },
      });
    });
  } catch (error) {
    console.error("Audit Logging Error:", error);
    // We don't throw here to avoid blocking the main operation if audit fails
    // In production, you might want to handle this differently (e.g., dead letter queue)
  }
}
