import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Testing Tenant model...");
  try {
    const tenantCount = await prisma.tenant.count();
    console.log("Tenant model exists! Count:", tenantCount);
  } catch (error: any) {
    console.error("Tenant model check failed!");
    console.error(error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
