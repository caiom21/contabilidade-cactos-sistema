import { jest, expect, describe, it, beforeEach } from '@jest/globals';

// ─── Mocks ───────────────────────────────────────────────────────────────────
jest.mock('@/lib/db', () => ({
  prisma: {
    taxRule: { findFirst: jest.fn() }
  }
}));

jest.mock('../iss-tax-engine', () => ({
  IssTaxEngine: {
    calculate: jest.fn()
  }
}));

jest.mock('../pernambuco-tax-engine', () => ({
  PernambucoTaxEngine: {
    calculate: jest.fn()
  }
}));

import { prisma } from '@/lib/db';
import { CactosTaxEngine } from '../cactos-tax-engine';
import { IssTaxEngine } from '../iss-tax-engine';
import { PernambucoTaxEngine } from '../pernambuco-tax-engine';
import { TaxEngineInput } from '../types';

const mockDb = prisma as any;

describe('CactosTaxEngine — Hybrid Audit & Classification', () => {
  const baseInput = {
    clientId: '00000000-0000-0000-0000-000000000001',
    documentId: 'doc-1',
    dataEmissao: new Date('2024-01-01'),
    regimeTributario: 'REGIME_NORMAL' as const,
    finalidadeCompra: 'REVENDA' as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Safety check: ensure findFirst is a mock
    if (typeof mockDb.taxRule.findFirst.mockResolvedValue !== 'function') {
       mockDb.taxRule.findFirst = jest.fn();
    }

    mockDb.taxRule.findFirst.mockResolvedValue({
      ncm: '85044010',
      aliquotaInterna: 2050n, 
      aliquotaFcp: 0n,
      isSubstTrib: false,
      reducaoBase: 0n,
      validFrom: new Date(),
    });

    (PernambucoTaxEngine.calculate as unknown as jest.Mock).mockResolvedValue({ 
        icmsCalculado: 0n, 
        warnings: [], 
        divergencia: 0n,
        divergenciaAbsoluta: 0n,
        divergenciaFavoravel: false,
        recoveryOpportunity: false
    });
  });

  describe('Classification Logic (NFe Inbound vs Outbound)', () => {
    it('should classify as ENTRADA if tpNF is 0', async () => {
      const input: TaxEngineInput = { ...baseInput, fiscalType: 'NFE', tpNF: 0, ufOrigem: 'SP', ufDestino: 'PE' };
      const result = await CactosTaxEngine.calculate(input);
      expect(result.warnings.some(w => w.includes('ENTRADA'))).toBe(true);
    });

    it('should classify as SAÍDA if tpNF is 1', async () => {
      const input: TaxEngineInput = { ...baseInput, fiscalType: 'NFE', tpNF: 1, ufOrigem: 'PE', ufDestino: 'SP' };
      const result = await CactosTaxEngine.calculate(input);
      expect(result.warnings.some(w => w.includes('SAÍDA'))).toBe(true);
    });

    it('should fallback to CFOP if tpNF is missing (Inbound)', async () => {
      const input: TaxEngineInput = { ...baseInput, fiscalType: 'NFE', cfop: '2102', ufOrigem: 'SP', ufDestino: 'PE' };
      const result = await CactosTaxEngine.calculate(input);
      expect(result.warnings.some(w => w.includes('ENTRADA'))).toBe(true);
    });

    it('should fallback to CFOP if tpNF is missing (Outbound)', async () => {
      const input: TaxEngineInput = { ...baseInput, fiscalType: 'NFE', cfop: '5102', ufOrigem: 'PE', ufDestino: 'SP' };
      const result = await CactosTaxEngine.calculate(input);
      expect(result.warnings.some(w => w.includes('SAÍDA'))).toBe(true);
    });
  });

  describe('NFSe Dispatch', () => {
    it('should route NFSE documents to IssTaxEngine', async () => {
      (IssTaxEngine.calculate as unknown as jest.Mock).mockResolvedValue({ icmsCalculado: 0n, warnings: [] });
      
      const input: TaxEngineInput = { ...baseInput, fiscalType: 'NFSE', valorServico: 1000n, ufOrigem: 'PE', ufDestino: 'PE' };
      await CactosTaxEngine.calculate(input);
      
      expect(IssTaxEngine.calculate).toHaveBeenCalled();
    });
  });
});
