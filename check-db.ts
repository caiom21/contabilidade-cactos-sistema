import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  try {
    const result = await prisma.$queryRaw`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'documents' 
      AND column_name = 'fiscal_type';
    `;
    console.log('Column check result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Error checking column:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
