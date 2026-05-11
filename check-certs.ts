import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const certs = await prisma.digitalCertificate.findMany({
    select: {
      id: true,
      clientId: true,
      expiryDate: true,
      // No sensitive data
    }
  });

  console.log('Certificates in DB:', certs.length);
  certs.forEach(c => {
    console.log(`- ID: ${c.id}, Client: ${c.clientId}, Expires: ${c.expiryDate}`);
  });

  const clients = await prisma.client.findMany({
    select: { id: true, nomeRazaoSocial: true, cnpj: true }
  });
  console.log('Clients in DB:', clients.length);
}

main().catch(console.error).finally(() => prisma.$disconnect());
