import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function toBigIntCentavos(value: unknown): bigint | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.round(value));
  if (typeof value === 'string') {
    const f = parseFloat(value);
    if (!isNaN(f)) {
      // Se contiver ponto decimal, tratamos como reais e convertemos para centavos
      return value.includes('.') ? BigInt(Math.round(f * 100)) : BigInt(Math.round(f));
    }
  }
  return null;
}

async function migrate() {
  console.log("🚀 Iniciando migração ETL: JSON extraMetadata -> Colunas BigInt...");

  const documents = await prisma.document.findMany({
    where: {
      OR: [
        { totalValue: null },
        { vIcms: null },
        { bcIcms: null }
      ]
    }
  });

  console.log(`📦 Encontrados ${documents.length} documentos para processar.`);

  let count = 0;
  for (const doc of documents) {
    const meta = (doc.extraMetadata as any) || {};
    
    const totalValue = toBigIntCentavos(meta.financials?.totalValue ?? meta.valorTotal ?? meta.valor_mercadoria_centavos);
    const vIcms      = toBigIntCentavos(meta.financials?.vIcms ?? meta.valorIcms ?? meta.icms_origem_centavos);
    const bcIcms     = toBigIntCentavos(meta.financials?.bcIcms ?? meta.bcIcms ?? meta.base_calculo_centavos);
    const vIpi       = toBigIntCentavos(meta.financials?.vIpi ?? meta.valorIpi ?? meta.valor_ipi_centavos);
    const vIcmsSt    = toBigIntCentavos(meta.financials?.vIcmsSt ?? meta.valorIcmsSt ?? meta.icms_st_centavos);

    if (totalValue !== null || vIcms !== null || bcIcms !== null || vIpi !== null || vIcmsSt !== null) {
      await prisma.document.update({
        where: { id: doc.id },
        data: {
          totalValue,
          vIcms,
          bcIcms,
          vIpi,
          vIcmsSt
        }
      });
      count++;
    }
  }

  console.log(`✅ Migração concluída. ${count} documentos atualizados.`);
}

migrate()
  .catch(e => {
    console.error("❌ Erro durante a migração:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
