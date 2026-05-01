import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log('No user found to assign as creator.');
    return;
  }

  console.log('Seeding TaxRule...');
  await prisma.taxRule.upsert({
    where: { id: '00000000-0000-0000-0000-000000000000' }, // Dummy to force create or ignore
    update: {},
    create: {
      ncm: '',
      ncmPrefix: '0000',
      description: 'Alíquota Modal — RICMS-PE (20,5%)',
      state: 'PE',
      aliquotaInterna: 2050,
      aliquotaFcp: 0,
      isSubstTrib: false,
      reducaoBase: 0,
      decretoNumero: 'Portaria SF/PE nº 188/2023',
      validFrom: new Date('2023-01-01T00:00:00Z'),
      createdByUserId: user.id,
    },
  }).catch(() => console.log('TaxRule seed already exists or failed.'));

  console.log('Seeding TaxBenefit (PRODEPE)...');
  await prisma.taxBenefit.createMany({
    data: [
      {
        tipo: 'PRODEPE',
        nome: 'PRODEPE — Crédito Presumido Geral (75%)',
        percentual: 7500,
        decretoNumero: 'Lei PE 11.675/1999',
        validFrom: new Date('1999-01-01T00:00:00Z'),
      },
      {
        tipo: 'CESTA_BASICA',
        nome: 'Cesta Básica PE — Redução de Base 33,33%',
        percentual: 3333,
        decretoNumero: 'RICMS-PE Decreto 44.650/2017',
        validFrom: new Date('2017-08-01T00:00:00Z'),
      }
    ],
    skipDuplicates: true,
  }).catch(() => console.log('TaxBenefit seeds already exist or failed.'));

  console.log('Seeding complete.');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
