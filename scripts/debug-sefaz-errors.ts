import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 2);

  const events = await prisma.certificateEvent.findMany({
    where: {
      performedBy: 'SYSTEM',
      createdAt: { gte: yesterday }
    },
    orderBy: { createdAt: 'desc' },
  });

  console.table(events.map(e => ({
    id: e.id,
    action: e.action,
    success: e.success,
    details: JSON.stringify(e.details)?.substring(0, 100),
    createdAt: e.createdAt
  })));
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
