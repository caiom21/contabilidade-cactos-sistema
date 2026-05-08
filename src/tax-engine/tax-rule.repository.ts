/**
 * @since v11.0 — TaxRuleRepository
 * Hierarchical NCM lookup: 8-digit → 4-digit prefix → 20.5% modal default.
 *
 * The `dataEmissao` parameter is CRITICAL: it ensures retroactive auditing
 * applies the rate that was valid at the emission date, not the current one.
 *
 * Base Legal: RICMS-PE (Decreto 44.650/2017) · Portaria SF nº 188/2023
 */
import { prisma } from '@/lib/db';
import { TaxRuleResolved, TaxRuleSource } from './types';

/** Modal rate of PE 2026 — hardcoded as last-resort fallback.
 *  Update whenever RICMS-PE publishes a new general rate. */
const ALIQUOTA_MODAL_PE_BPS = 2050n; // 20.5% — Portaria SF/PE nº 188/2023

// Prisma row type helper (non-null findFirst result)
type TaxRuleRow = NonNullable<Awaited<ReturnType<typeof prisma.taxRule.findFirst>>>;

/**
 * Resolves the applicable tax rule for a given NCM, state and emission date.
 *
 * Hierarchy:
 *   1. Exact NCM match (8 digits)   → source: NCM_EXACT
 *   2. NCM prefix match (4 digits)  → source: NCM_PREFIX
 *   3. Modal default (20.5%)        → source: MODAL_DEFAULT
 */
export async function resolveTaxRule(
  ncm:         string,
  state:       string,
  dataEmissao: Date,
): Promise<TaxRuleResolved> {
  const ncmClean  = ncm.replace(/\D/g, '').padStart(8, '0');
  const ncmPrefix = ncmClean.slice(0, 4);

  const validityFilter = {
    validFrom: { lte: dataEmissao },
    OR: [
      { validUntil: null },
      { validUntil: { gte: dataEmissao } },
    ],
  };

  // ── 1st attempt: Exact NCM (8 digits) ────────────────────────────────────
  const exact = await prisma.taxRule.findFirst({
    where: {
      ncm:   ncmClean,
      state,
      ...validityFilter,
    },
    orderBy: { validFrom: 'desc' }, // most recent still-valid rule
  });

  if (exact) return mapToResolved(exact, 'NCM_EXACT');

  // ── 2nd attempt: NCM prefix (4 digits) ───────────────────────────────────
  // Prefix rules have ncm = '' and ncmPrefix filled
  const prefix = await prisma.taxRule.findFirst({
    where: {
      ncmPrefix,
      state,
      ncm: { equals: '' },
      ...validityFilter,
    },
    orderBy: { validFrom: 'desc' },
  });

  if (prefix) return mapToResolved(prefix, 'NCM_PREFIX');

  // ── 3rd attempt: Modal rate (20.5%) ──────────────────────────────────────
  console.warn(
    `[TaxRuleRepository] NCM "${ncmClean}" has no specific rule in ${state}. ` +
    `Applying modal rate ${ALIQUOTA_MODAL_PE_BPS}bps.`
  );

  return {
    source:          'MODAL_DEFAULT',
    ncm:             ncmClean,
    aliquotaInterna: ALIQUOTA_MODAL_PE_BPS,
    aliquotaFcp:     0n,
    mvaOriginal:     undefined,
    isSubstTrib:     false,
    reducaoBase:     0n,
    beneficioTipo:   undefined,
    decretoNumero:   'Portaria SF/PE nº 188/2023 (Alíquota Modal)',
    validFrom:       new Date('2023-01-01'),
  };
}

// ─── Mapper ──────────────────────────────────────────────────────────────────

function mapToResolved(row: TaxRuleRow, source: TaxRuleSource): TaxRuleResolved {
  return {
    source,
    ncm:             row.ncm,
    aliquotaInterna: BigInt(row.aliquotaInterna),
    aliquotaFcp:     BigInt(row.aliquotaFcp),
    mvaOriginal:     row.mvaOriginal != null ? BigInt(row.mvaOriginal) : undefined,
    mvaNaoAjustada:  row.mvaNaoAjustada,
    isSubstTrib:     row.isSubstTrib,
    reducaoBase:     BigInt(row.reducaoBase),
    beneficioTipo:   row.beneficioTipo ?? undefined,
    decretoNumero:   row.decretoNumero ?? undefined,
    validFrom:       row.validFrom,
  };
}
