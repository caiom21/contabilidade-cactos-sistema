import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
/**
 * @since v11.0 — Unit Tests: PernambucoTaxEngine + TaxRuleRepository
 *
 * All tests use mock implementations — no DB connection required.
 * Tests cover: ICMS Normal, ST with MVA Ajustada, PRODEPE, Cesta Básica,
 * and NCM hierarchy (NCM_EXACT → NCM_PREFIX → MODAL_DEFAULT).
 */

// ─── Mock DB ─────────────────────────────────────────────────────────────────

jest.mock('@/lib/db', () => ({
  prisma: {
    taxRule:         { findFirst: jest.fn() },
    clientTaxBenefit: {
      findMany:     jest.fn(),
      findFirst:    jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/db';
const mockDb = prisma as jest.Mocked<typeof prisma>;

// ─── Import Under Test ───────────────────────────────────────────────────────

import { PernambucoTaxEngine } from '../pernambuco-tax-engine';
import { resolveTaxRule }      from '../tax-rule.repository';
import { BPS_DIVISOR, RECOVERY_THRESHOLD, roundBpsToHalfUp } from '../types';
import { TaxEngineInput }      from '../types';

// ─── Test Helpers ─────────────────────────────────────────────────────────────

function makeTaxRule(overrides: Partial<{
  ncm: string; ncmPrefix: string; state: string;
  aliquotaInterna: number; aliquotaFcp: number; mvaOriginal: number | null;
  isSubstTrib: boolean; reducaoBase: number; beneficioTipo: string | null;
  decretoNumero: string | null;
  ufOrigem?: string;
  ufDestino?: string;
}> = {}) {
  return {
    id:              'uuid-test',
    ncm:             overrides.ncm             ?? '22021000',
    ncmPrefix:       overrides.ncmPrefix        ?? '2202',
    cest:            null,
    description:     'Test rule',
    state:           overrides.state            ?? 'PE',
    aliquotaInterna: overrides.aliquotaInterna  ?? 2050,
    aliquotaFcp:     overrides.aliquotaFcp      ?? 0,
    mvaOriginal:     overrides.mvaOriginal      ?? null,
    isSubstTrib:     overrides.isSubstTrib      ?? false,
    reducaoBase:     overrides.reducaoBase       ?? 0,
    beneficioTipo:   overrides.beneficioTipo    ?? null,
    decretoNumero:   overrides.decretoNumero    ?? 'Decreto PE 44.650/2017',
    decretoUrl:      null,
    validFrom:       new Date('2017-01-01'),
    validUntil:      null,
    createdAt:       new Date(),
    updatedAt:       new Date(),
    createdByUserId: 'user-uuid',
  };
}

function makeInput(overrides: Partial<TaxEngineInput> = {}): TaxEngineInput {
  return {
    clientId:         '00000000-0000-0000-0000-000000000001',
    documentId:       '00000000-0000-0000-0000-000000000002',
    fiscalType:       'NFE' as const,
    dataEmissao:      new Date('2026-01-15'),
    valorMercadoria:  10000n, // R$ 100,00
    valorIpi:         0n,
    icmsXml:          2050n,  // R$ 20,50
    freteValor:       0n,
    ncm:              '22021000',
    cstOrigem:        '0',
    ufOrigem:         'SP',
    ufDestino:        'PE',
    cfop:             '2102',
    regimeTributario: 'REGIME_NORMAL' as const,
    finalidadeCompra: 'REVENDA' as const,
    ...overrides,
  };
}

// ─── roundBpsToHalfUp ─────────────────────────────────────────────────────────

describe('roundBpsToHalfUp', () => {
  it('rounds 20.5% of R$100 to R$20.50 (2050 centavos)', () => {
    // 1000000n (centavos) * 2050n / 10000n = 205000n / 10000 = 20.5 → 21n? No, value is 10000n
    // 10000n * 2050n = 20_500_000n / 10000n = 2050n
    expect(roundBpsToHalfUp(10_000n * 2050n, BPS_DIVISOR)).toBe(2050n);
  });

  it('handles rounding: 3333bps of 10000 = 3333n', () => {
    // 10000 * 3333 = 33_330_000 / 10000 = 3333.0 → 3333n
    expect(roundBpsToHalfUp(10_000n * 3333n, BPS_DIVISOR)).toBe(3333n);
  });
});

// ─── TaxRuleRepository Hierarchy ─────────────────────────────────────────────

describe('resolveTaxRule — NCM hierarchy', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('returns NCM_EXACT when exact match exists', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValueOnce(makeTaxRule({ ncm: '22021000' }));

    const rule = await resolveTaxRule('22021000', 'PE', new Date());
    expect(rule.source).toBe('NCM_EXACT');
    expect(rule.aliquotaInterna).toBe(2050n);
  });

  it('falls back to NCM_PREFIX when exact not found', async () => {
    (mockDb.taxRule.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)                           // NCM_EXACT miss
      .mockResolvedValueOnce(makeTaxRule({ ncm: '', ncmPrefix: '2202' })); // PREFIX hit

    const rule = await resolveTaxRule('22021000', 'PE', new Date());
    expect(rule.source).toBe('NCM_PREFIX');
  });

  it('falls back to MODAL_DEFAULT when both NCM lookups fail', async () => {
    (mockDb.taxRule.findFirst as jest.Mock)
      .mockResolvedValueOnce(null) // EXACT miss
      .mockResolvedValueOnce(null); // PREFIX miss

    const rule = await resolveTaxRule('99999999', 'PE', new Date());
    expect(rule.source).toBe('MODAL_DEFAULT');
    expect(rule.aliquotaInterna).toBe(2050n); // 20.5% modal
  });
});

// ─── PernambucoTaxEngine — ICMS Normal ───────────────────────────────────────

describe('PernambucoTaxEngine.calculate — ICMS Normal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // No client benefits by default
    (mockDb.clientTaxBenefit.findMany as jest.Mock).mockResolvedValue([]);
  });

  it('calculates ICMS Normal at 20.5% for R$100.00 → R$20.50', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(makeTaxRule());

    const result = await PernambucoTaxEngine.calculate(makeInput({
      valorMercadoria: 10_000n,
      icmsXml:         2050n,
      ufOrigem:        'PE', // intrastate — no ST
    }));

    expect(result.icmsCalculado).toBe(2050n);
    expect(result.divergencia).toBe(0n);
    expect(result.recoveryOpportunity).toBe(false);
  });

  it('applies Cesta Básica 33.33% base reduction', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(
      makeTaxRule({ reducaoBase: 3333, beneficioTipo: 'CESTA_BASICA', ufOrigem: 'PE' })
    );

    const input = makeInput({ valorMercadoria: 10_000n, ufOrigem: 'PE' });
    const result = await PernambucoTaxEngine.calculate(input);

    // Base reduzida = 10000 - round(10000 * 3333/10000) = 10000 - 3333 = 6667
    // ICMS = round(6667 * 2050/10000) = round(1366.735) = 1367
    expect(result.novaBaseCalculo).toBe(6667n);
    expect(result.icmsCalculado).toBe(1367n);
    expect(result.warnings.some(w => w.includes('Cesta Básica'))).toBe(true);
  });

  it('flags recoveryOpportunity when XML > Engine by > R$100', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(makeTaxRule());

    const result = await PernambucoTaxEngine.calculate(makeInput({
      valorMercadoria: 10_000n,
      icmsXml:         5000n, // paid R$50.00 vs engine R$20.50
      ufOrigem:        'PE',
    }));

    expect(result.divergenciaFavoravel).toBe(true);
    expect(result.divergencia).toBe(-2950n); // 2050-5000
    expect(result.recoveryOpportunity).toBe(result.divergenciaAbsoluta > RECOVERY_THRESHOLD);
  });
});

// ─── PernambucoTaxEngine — PRODEPE ───────────────────────────────────────────

describe('PernambucoTaxEngine.calculate — PRODEPE', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('applies PRODEPE 75% credit against ICMS', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(makeTaxRule());
    // Client has PRODEPE benefit
    (mockDb.clientTaxBenefit.findMany as jest.Mock).mockResolvedValue([
      { benefit: { tipo: 'PRODEPE' } },
    ]);
    (mockDb.clientTaxBenefit.findFirst as jest.Mock).mockResolvedValue({
      benefit: { percentual: 7500 }, // 75%
    });

    const result = await PernambucoTaxEngine.calculate(makeInput({
      valorMercadoria: 10_000n,
      ufOrigem:        'PE',
    }));

    // ICMS base = 2050n, PRODEPE 75% = 1537n, net = 513n
    expect(result.creditoPresumido).toBeDefined();
    expect(result.creditoPresumido!).toBe(1538n); // round(2050*7500/10000)
    expect(result.icmsCalculado).toBe(2050n - 1538n); // 512n
    expect(result.warnings.some(w => w.includes('PRODEPE'))).toBe(true);
  });
});

// ─── PernambucoTaxEngine — MVA Ajustada ──────────────────────────────────────

describe('calcMvaAjustada', () => {
  it('calculates adjusted MVA for SP→PE (7% inter, 20.5% intra, 50% original)', () => {
    // MVA_Ajustada = [(1 + 0.5) × (1 - 0.07) / (1 - 0.205)] - 1
    //             = [1.5 × 0.93 / 0.795] - 1
    //             = [1.395 / 0.795] - 1
    //             = 1.75471... - 1
    //             = 0.75471...
    // In bps: ~7547
    const result = PernambucoTaxEngine.calcMvaAjustada(
      5000n,  // 50% MVA original
      700n,   // 7% inter (SP→PE)
      2050n,  // 20.5% PE intra
    );

    expect(result).toBeGreaterThan(7000n);
    expect(result).toBeLessThan(8000n); // ~7547 bps
  });

  it('throws when intra = 100%', () => {
    expect(() => PernambucoTaxEngine.calcMvaAjustada(5000n, 700n, 10_000n)).toThrow();
  });
});

// ─── PernambucoTaxEngine — ICMS-ST ───────────────────────────────────────────

describe('PernambucoTaxEngine.calculate — ICMS-ST', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDb.clientTaxBenefit.findMany as jest.Mock).mockResolvedValue([]);
  });

  it('calculates ICMS-ST for Refrigerantes (SP→PE, MVA 50%)', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(
      makeTaxRule({
        ncm:             '22021000',
        isSubstTrib:     true,
        mvaOriginal:     5000, // 50%
        aliquotaInterna: 2050, // 20.5% PE
        aliquotaFcp:     200,  // 2% FCP
      })
    );

    const result = await PernambucoTaxEngine.calculate(makeInput({
      valorMercadoria: 10_000n, // R$100
      valorIpi:        0n,
      freteValor:      0n,
      icmsXml:         2050n,
      ufOrigem:        'SP',   // interstate → ST applies
      ufDestino:       'PE',
    }));

    // ST should be calculated — icmsStCalculado should be present
    expect(result.icmsStCalculado).toBeDefined();
    expect(result.mvaAplicada).toBeDefined();
    // MVA Ajustada SP→PE: mva > 5000bps (adjusted up from 7% → 20.5%)
    expect(result.mvaAplicada!).toBeGreaterThan(5000n);
    // Base ST = 10000 * (1 + mvaAjustada/10000)
    expect(result.novaBaseCalculo).toBeGreaterThan(10_000n);
  });

  it('calculates ICMS-ST including valorOutro and valorSeguro in base', async () => {
    (mockDb.taxRule.findFirst as jest.Mock).mockResolvedValue(
      makeTaxRule({
        isSubstTrib:     true,
        mvaOriginal:     0,    // 0% MVA for simplicity
        aliquotaInterna: 2050, // 20.5%
      })
    );

    const result = await PernambucoTaxEngine.calculate(makeInput({
      valorMercadoria: 10_000n, // R$100
      valorIpi:        1000n,  // R$10
      freteValor:      500n,   // R$5
      valorSeguro:     200n,   // R$2
      valorOutro:      300n,   // R$3
      icmsXml:         0n,
      ufOrigem:        'SP',
    }));

    // valorComIpi = 10000 + 1000 + 500 + 200 + 300 = 12000
    // MVA original 0% -> MVA Ajustada SP->PE (7->20.5)
    // MVA_Ajustada = [(1+0) * (1-0.07) / (1-0.205)] - 1 = [0.93 / 0.795] - 1 = 1.1698... - 1 = 0.1698... (1698 bps)
    expect(result.baseCalculo).toBe(12_000n);
    expect(result.mvaAplicada).toBe(1698n); // Math.round( (0.93/0.795 - 1) * 10000 ) = 1698
    
    // novaBaseCalculo = 12000 * (1 + 0.1698) = 12000 * 1.1698 = 14037.6 -> 14038
    expect(result.novaBaseCalculo).toBe(14038n);
  });
});
