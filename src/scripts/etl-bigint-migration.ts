/**
 * @since v11.0 — ETL: extraMetadata JSON → BigInt columns
 *
 * Migrates existing Documents that have financial data only in the `extraMetadata`
 * JSON field to the dedicated BigInt columns (totalValue, bcIcms, vIcms, vIcmsSt).
 *
 * Run: npx ts-node --project tsconfig.json -e "require('./src/scripts/etl-bigint-migration')"
 * Or:  npx tsx src/scripts/etl-bigint-migration.ts
 *
 * Safety:
 *   - Processes in batches of 100 to avoid locking the table
 *   - Only updates rows where totalValue IS NULL (idempotent)
 *   - Logs a summary at the end
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BATCH_SIZE = 100;

/** Convert a raw JSON number (reais with decimals) or centavo integer to BigInt centavos */
function toCentavosBigInt(raw: unknown): bigint | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'bigint') return raw;

  const n = Number(raw);
  if (isNaN(n)) return null;

  // Heuristic: if value looks like it's already in centavos (integer, large)
  // it would have been stored as Number(centavos). If it looks like reais (has decimals)
  // multiply by 100. We use the presence of fractional part as the signal.
  if (Number.isInteger(n) && n > 10000) {
    // Likely already centavos (stored as Number from a BigInt)
    return BigInt(n);
  }

  // Float reais → centavos (round half-up)
  return BigInt(Math.round(n * 100));
}

interface ExtraMetadata {
  icms_origem_centavos?: unknown;
  base_calculo_centavos?: unknown;
  vIcmsSt?: unknown;
  financials?: {
    totalValue?: unknown;
    vIcms?: unknown;
    bcIcms?: unknown;
    vIcmsSt?: unknown;
    vIpi?: unknown;
  };
  // Legacy keys from older parsers
  totalValue?: unknown;
  vICMS?: unknown;
  vBC?: unknown;
  vICMSST?: unknown;
  vNF?: unknown;
}

async function main() {
  console.log('🔄 ETL: Migrating extraMetadata JSON → BigInt columns');
  console.log(`   Batch size: ${BATCH_SIZE}`);

  let offset = 0;
  let totalProcessed = 0;
  let totalSkipped = 0;
  let totalErrors = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // Fetch batch of documents where totalValue is still null
    const batch = await prisma.document.findMany({
      where:  { totalValue: null },
      select: { id: true, extraMetadata: true },
      take:   BATCH_SIZE,
      skip:   offset,
      orderBy: { createdAt: 'asc' },
    });

    if (batch.length === 0) break;

    console.log(`   Processing batch of ${batch.length} documents (offset ${offset})…`);

    for (const doc of batch) {
      try {
        const meta = (doc.extraMetadata ?? {}) as ExtraMetadata;

        // Extract from financials sub-object (v11.0 FiscalParserFactory format)
        const fin = meta.financials;

        const totalValue =
          toCentavosBigInt(fin?.totalValue) ??
          toCentavosBigInt(meta.vNF) ??
          null;

        const vIcms =
          toCentavosBigInt(fin?.vIcms) ??
          toCentavosBigInt(meta.icms_origem_centavos) ??
          toCentavosBigInt(meta.vICMS) ??
          null;

        const bcIcms =
          toCentavosBigInt(fin?.bcIcms) ??
          toCentavosBigInt(meta.base_calculo_centavos) ??
          toCentavosBigInt(meta.vBC) ??
          null;

        const vIcmsSt =
          toCentavosBigInt(fin?.vIcmsSt) ??
          toCentavosBigInt(meta.vIcmsSt) ??
          toCentavosBigInt(meta.vICMSST) ??
          null;

        const vIpi =
          toCentavosBigInt(fin?.vIpi) ??
          null;

        // Skip if we couldn't extract anything meaningful
        if (totalValue === null && vIcms === null && bcIcms === null) {
          totalSkipped++;
          continue;
        }

        await prisma.document.update({
          where: { id: doc.id },
          data: {
            ...(totalValue !== null && { totalValue }),
            ...(vIcms     !== null && { vIcms }),
            ...(bcIcms    !== null && { bcIcms }),
            ...(vIcmsSt   !== null && { vIcmsSt }),
            ...(vIpi      !== null && { vIpi }),
          },
        });

        totalProcessed++;
      } catch (err) {
        console.error(`   ❌ Error on document ${doc.id}:`, err);
        totalErrors++;
      }
    }

    offset += BATCH_SIZE;
  }

  // Final validation
  const remaining = await prisma.document.count({ where: { totalValue: null } });

  console.log('\n✅ ETL Complete');
  console.log(`   Migrated:  ${totalProcessed}`);
  console.log(`   Skipped:   ${totalSkipped} (no extractable data in JSON)`);
  console.log(`   Errors:    ${totalErrors}`);
  console.log(`   Remaining null: ${remaining} (documents with no fiscal metadata)`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
