import { describe, it, expect, jest as jest_vi, beforeEach } from '@jest/globals';

// ─── Mocks ───────────────────────────────────────────────────────────────────
jest_vi.mock('@/lib/db', () => ({
  prisma: {
    clientTaxBenefit: { findMany: jest_vi.fn(), findFirst: jest_vi.fn() },
    taxRule: { findFirst: jest_vi.fn() },
  },
}));

import { PernambucoTaxEngine } from '../pernambuco-tax-engine';
import { TaxEngineInput } from '../types';
import { prisma } from '@/lib/db';

type MockedDatabase = jest_vi.Mocked<{
  clientTaxBenefit: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
  };
  taxRule: {
    findFirst: jest.Mock;
  };
}>;

const mockDb = prisma as unknown as MockedDatabase;

describe('PernambucoTaxEngine — Advanced PE Rules (Base Dupla / DIFAL)', () => {
  beforeEach(() => {
    jest_vi.clearAllMocks();
    if (
      !mockDb.clientTaxBenefit ||
      typeof (mockDb.clientTaxBenefit.findMany as jest_vi.Mock).mockResolvedValue !== 'function'
    ) {
      mockDb.clientTaxBenefit = { findMany: jest_vi.fn(), findFirst: jest_vi.fn() };
    }
    if (
      !mockDb.taxRule ||
      typeof (mockDb.taxRule.findFirst as jest_vi.Mock).mockImplementation !== 'function'
    ) {
      mockDb.taxRule = { findFirst: jest_vi.fn() };
    }
    (mockDb.taxRule.findFirst as jest_vi.Mock).mockImplementation(async ({ where }: any) => {
      const ncm = where.ncm === 'equals' ? '' : String(where.ncm);
      if (ncm === '00000025') {
        return {
          ncm,
          aliquotaInterna: 2500n,
          aliquotaFcp: 0n,
          mvaOriginal: 5145n,
          mvaNaoAjustada: ncm === '00000025',
          isSubstTrib: true,
          reducaoBase: 0n,
          validFrom: new Date(),
        };
      }
      return null;
    });
    // Default no benefits
    (mockDb.clientTaxBenefit.findMany as jest_vi.Mock).mockResolvedValue([]);
  });

  it('Cenário 1: Regime Normal (Revenda) 7% interestadual', async () => {
    const input: TaxEngineInput = {
      clientId: '00000000-0000-0000-0000-000000000001',
      documentId: 'doc-1',
      fiscalType: 'NFE',
      dataEmissao: new Date(),
      valorMercadoria: 44000_00n, // R$ 44.000,00
      icmsXml: 3080_00n,          // 7% de 44.000 (Crédito de origem)
      ufOrigem: 'SP',
      ufDestino: 'PE',
      regimeTributario: 'REGIME_NORMAL',
      finalidadeCompra: 'REVENDA',
      ncm: '00000000',
    };

    const result = await PernambucoTaxEngine.calculate(input);

    // Planilha: R$ 7.471,70
    expect(result.icmsCalculado).toBe(7471_70n);
  });

  it('Cenário 2: Uso e Consumo (Normal) 7% interestadual', async () => {
    const input: TaxEngineInput = {
      clientId: '00000000-0000-0000-0000-000000000001',
      documentId: 'doc-2',
      fiscalType: 'NFE',
      dataEmissao: new Date(),
      valorMercadoria: 5000_00n, // R$ 5.000,00
      icmsXml: 350_00n,          // 7% de 5.000
      ufOrigem: 'SP',
      ufDestino: 'PE',
      regimeTributario: 'REGIME_NORMAL',
      finalidadeCompra: 'USO_CONSUMO',
      ncm: '00000000',
    };

    const result = await PernambucoTaxEngine.calculate(input);

    // Planilha: R$ 789,62
    expect(result.icmsCalculado).toBe(789_62n);
  });

  it('Cenário 3: Simples Nacional 4% interestadual (Alíquota 4.86%)', async () => {
    const input: TaxEngineInput = {
      clientId: '00000000-0000-0000-0000-000000000001',
      documentId: 'doc-3',
      fiscalType: 'NFE',
      dataEmissao: new Date(),
      valorMercadoria: 1000_00n, // R$ 1.000,00
      icmsXml: 40_00n,           // 4%
      ufOrigem: 'SP',
      ufDestino: 'PE',
      regimeTributario: 'SIMPLES_NACIONAL',
      finalidadeCompra: 'REVENDA',
      ncm: '00000000',
      cstOrigem: '4',
      aliquotaSimplesBps: 486n,
    };

    const result = await PernambucoTaxEngine.calculate(input);

    // Planilha: R$ 61,13
    expect(result.icmsCalculado).toBe(61_13n);
  });

  it('Cenário 4: ICMS-ST (MVA 51,45%) 4% interestadual (Alíquota 25%)', async () => {
    const input: TaxEngineInput = {
      clientId: '00000000-0000-0000-0000-000000000001',
      documentId: 'doc-4',
      fiscalType: 'NFE',
      dataEmissao: new Date(),
      valorMercadoria: 6724_80n, // R$ 6.724,80
      icmsXml: 268_99n,          // 4%
      ufOrigem: 'SP',
      ufDestino: 'PE',
      regimeTributario: 'REGIME_NORMAL',
      finalidadeCompra: 'REVENDA',
      ncm: 'ST_25_PERCENT',
      cstOrigem: '4',
    };

    const result = await PernambucoTaxEngine.calculate(input);

    // Planilha: R$ 2.277,18
    expect(result.icmsCalculado).toBeGreaterThanOrEqual(2277_18n);
    expect(result.icmsCalculado).toBeLessThanOrEqual(2277_19n);
  });
});
