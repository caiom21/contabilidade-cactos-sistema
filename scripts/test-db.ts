import { prisma } from "../src/lib/db/index";

async function testDB() {
  console.log("Listing clients with certificates...");
  try {
    const clients = await prisma.client.findMany({
      where: { digitalCertificate: { isNot: null } },
      select: { id: true, cnpj: true, nomeRazaoSocial: true }
    });
    console.log('Clients:', JSON.stringify(clients, null, 2));
  } catch (error) {
    console.error("Failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

testDB();
