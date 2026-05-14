import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Applying migration via $executeRaw...');
    await prisma.$executeRawUnsafe(`
      ALTER TABLE client_configurations 
      ADD COLUMN IF NOT EXISTS sefaz_blocked_until TIMESTAMPTZ;
    `);
    await prisma.$executeRawUnsafe(`
      ALTER TABLE client_configurations 
      ADD COLUMN IF NOT EXISTS sefaz_block_reason TEXT;
    `);
    console.log('Migration successful!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
