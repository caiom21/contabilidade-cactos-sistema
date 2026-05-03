import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { calculateTax } from "@/lib/calculations/tax-engine";

describe("Tax Engine - ICMS Fronteiras", () => {
  test("Calcula ICMS Antecipado Simples Nacional (frontier_sn)", () => {
    const formula: any = {
      type: "frontier_sn",
      aliq_interna: 18,
      aliq_inter: 12
    };
    
    const baseValue = 1000; // R$ 1.000,00
    const result = calculateTax(baseValue, formula);
    
    // Esperado: 6% de 1000 = 60,00 (6000 centavos)
    expect(result.calculatedTax).toBe(6000n);
  });

  test("Calcula ICMS Antecipado Produtos Normais (frontier_normal)", () => {
    const formula: any = {
      type: "frontier_normal",
      aliq_interna: 18,
      aliq_inter: 12,
      mva_percent: 40
    };
    
    // Base ST = 1000 * 1.4 = 1400
    // Débito ST = 1400 * 18% = 252
    // Crédito Origem = 1000 * 12% = 120
    // Total = 252 - 120 = 132 (13200 centavos)
    const baseValue = 1000;
    const result = calculateTax(baseValue, formula);
    
    expect(result.calculatedTax).toBe(13200n);
  });

  test("Calcula ICMS DIFAL (frontier_difal)", () => {
    const formula: any = {
      type: "frontier_difal",
      aliq_interna: 18,
      aliq_inter: 12
    };
    
    const baseValue = 1000;
    const result = calculateTax(baseValue, formula);
    
    expect(result.calculatedTax).toBe(6000n);
  });
});
