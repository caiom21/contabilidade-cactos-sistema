import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Checking for locks...");
  try {
    const locks = await prisma.$executeRawUnsafe(`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = 'postgres'
        AND pid <> pg_backend_pid()
        AND state = 'idle';
    `);
    console.log("Terminated idle connections:", locks);
  } catch (error: any) {
    console.error("Failed to kill locks:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
