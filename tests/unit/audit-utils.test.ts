import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { parsePercentToBps, ScraperError } from "@/audit-engine/utils";

describe("Audit Engine Utils — parsePercentToBps", () => {
  it("should parse standard percentage strings", () => {
    expect(parsePercentToBps("18%")).toBe(1800n);
    expect(parsePercentToBps("20.5%")).toBe(2050n);
    expect(parsePercentToBps("12")).toBe(1200n);
  });

  it("should handle spaces and commas", () => {
    expect(parsePercentToBps(" 18,5 % ")).toBe(1850n);
    expect(parsePercentToBps("20,5")).toBe(2050n);
  });

  it("should return 0n for empty/null values", () => {
    expect(parsePercentToBps("")).toBe(0n);
    expect(parsePercentToBps(null as any)).toBe(0n);
  });

  it("should throw ScraperError for invalid values", () => {
    expect(() => parsePercentToBps("invalido")).toThrow(ScraperError);
    expect(() => parsePercentToBps("invalido")).toThrow("Valor percentual inválido: invalido");
  });
});
