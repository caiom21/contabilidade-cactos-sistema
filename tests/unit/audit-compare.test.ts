import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { calcDivergencia } from "@/audit-engine/compare";

describe("Audit Engine Compare — calcDivergencia", () => {
  const mockEconetData: any = {
    ncm: "12345678",
    uf: "SP",
    aliquotaInterna: 1800n,
    aliquotaInterest: 1200n,
    scraped_at: new Date(),
    scraper_version: "1.0.0",
  };

  it("should return status 'ok' when divergence is within threshold", () => {
    const icmsXml = 10000n; // R$ 100,00
    const engineOutput: any = { calculatedTax: 15000n }; // R$ 150,00
    // Divergencia = 5000n (R$ 50,00) <= 10000n threshold
    
    const result = calcDivergencia(icmsXml, engineOutput, mockEconetData, "doc-123");
    
    expect(result.status).toBe("ok");
    expect(result.needsContestation).toBe(false);
    expect(result.divergenciaCentavos).toBe(5000n);
  });

  it("should return status 'divergent' when divergence exceeds threshold", () => {
    const icmsXml = 10000n; // R$ 100,00
    const engineOutput: any = { calculatedTax: 25000n }; // R$ 250,00
    // Divergencia = 15000n (R$ 150,00) > 10000n threshold
    
    const result = calcDivergencia(icmsXml, engineOutput, mockEconetData, "doc-123");
    
    expect(result.status).toBe("divergent");
    expect(result.needsContestation).toBe(true);
    expect(result.divergenciaCentavos).toBe(15000n);
  });

  it("should handle calculated tax being lower than XML tax", () => {
    const icmsXml = 25000n; // R$ 250,00
    const engineOutput: any = { calculatedTax: 10000n }; // R$ 100,00
    // Divergencia = 15000n (R$ 150,00) > 10000n threshold
    
    const result = calcDivergencia(icmsXml, engineOutput, mockEconetData, "doc-123");
    
    expect(result.status).toBe("divergent");
    expect(result.needsContestation).toBe(true);
    expect(result.divergenciaCentavos).toBe(15000n);
  });
});
