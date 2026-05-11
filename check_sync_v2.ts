
import { prisma } from "./src/lib/db/index.ts";

async function main() {
  try {
    console.log("--- Capturas Recentes (capture_jobs) ---");
    const recentJobs = await prisma.captureJob.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
    });
    console.table(recentJobs.map(j => ({
      id: j.id,
      status: j.status,
      certificateId: j.certificateId,
      message: j.lastError || "Success",
      createdAt: j.createdAt.toISOString()
    })));

    console.log("\n--- Auditoria de Sincronização (audit_logs) ---");
    const logs = await prisma.auditLog.findMany({
      where: {
        resource: "FISCAL_SYNC"
      },
      take: 10,
      orderBy: { createdAt: "desc" },
    });
    console.table(logs.map(l => ({
      action: l.action,
      details: l.details,
      createdAt: l.createdAt.toISOString()
    })));

  } catch (error) {
    console.error("Erro ao consultar o banco:", error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
