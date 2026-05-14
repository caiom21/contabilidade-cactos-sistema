import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const clientId = '6833f346-a2b3-4c0f-9f8c-637fc7c55ada';
  
  console.log(`--- ÚLTIMOS EVENTOS SEFAZ (Client: ${clientId}) ---`);
  const events = await prisma.certificateEvent.findMany({
    where: { 
      clientId,
      action: { in: ['SEFAZ_CAPTURE_STARTED', 'SEFAZ_CAPTURE_COMPLETED', 'DECRYPTION_FAILED'] }
    },
    take: 5,
    orderBy: { createdAt: 'desc' },
  });

  events.forEach(e => {
    console.log(`[${e.createdAt.toISOString()}] ${e.action} | Sucesso: ${e.success}`);
    if (e.details) {
      const details = e.details as any;
      if (details.errorMessage) console.log(`  Erro: ${details.errorMessage}`);
      if (details.downloaded !== undefined) {
        console.log(`  Resumo: Downloaded: ${details.downloaded}, Skipped: ${details.skipped}, Errors: ${details.errors}`);
      }
    }
  });

  console.log('\n--- ÚLTIMOS DOCUMENTOS CAPTURADOS ---');
  const docs = await prisma.document.findMany({
    where: { clientId, sourceType: 'SEFAZ_CAPTURE' },
    take: 5,
    orderBy: { createdAt: 'desc' },
  });

  docs.forEach(d => {
    console.log(`[${d.createdAt.toISOString()}] Key: ${d.nfeAccessKey} | Status: ${d.parseStatus}`);
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
