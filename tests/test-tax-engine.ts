import { calculateTax } from "../src/lib/calculations/tax-engine";
import { fromCents } from "../src/lib/utils/money";

async function testSimplesNacional() {
  console.log("--- Testando Simples Nacional (Antecipação) ---");
  const formula: any = {
    type: "frontier_sn",
    aliq_interna: 18,
    aliq_inter: 12
  };
  
  const baseValue = 1000; // R$ 1.000,00
  const result = calculateTax(baseValue, formula);
  
  console.log(`Base: R$ ${baseValue.toFixed(2)}`);
  console.log(`Alíquota Interna: ${formula.aliq_interna}%`);
  console.log(`Alíquota Inter: ${formula.aliq_inter}%`);
  console.log(`Imposto Calculado (centavos): ${result.calculatedTax}`);
  console.log(`Imposto Calculado (Decimal): ${fromCents(result.calculatedTax).toString()}`);
  
  const expectedCents = 6000n; // R$ 60,00
  if (result.calculatedTax === expectedCents) {
    console.log("✅ SUCESSO: Cálculo bateu com o esperado (R$ 60,00)");
  } else {
    console.log(`❌ FALHA: Esperado ${expectedCents}, recebido ${result.calculatedTax}`);
  }
}

async function testNormalST() {
  console.log("\n--- Testando Produtos Normais (Antecipação ST) ---");
  const formula: any = {
    type: "frontier_normal",
    aliq_interna: 18,
    aliq_inter: 12,
    mva_percent: 40
  };
  
  const baseValue = 1000; // R$ 1.000,00
  // Base ST = 1000 * 1.4 = 1400
  // Débito ST = 1400 * 18% = 252
  // Crédito Origem = 1000 * 12% = 120
  // Total = 252 - 120 = 132
  
  const result = calculateTax(baseValue, formula);
  
  console.log(`Base: R$ ${baseValue.toFixed(2)}`);
  console.log(`MVA: ${formula.mva_percent}%`);
  console.log(`Imposto Calculado (centavos): ${result.calculatedTax}`);
  console.log(`Imposto Calculado (Decimal): ${fromCents(result.calculatedTax).toString()}`);
  
  const expectedCents = 13200n; // R$ 132,00
  if (result.calculatedTax === expectedCents) {
    console.log("✅ SUCESSO: Cálculo bateu com o esperado (R$ 132,00)");
  } else {
    console.log(`❌ FALHA: Esperado ${expectedCents}, recebido ${result.calculatedTax}`);
  }
}

testSimplesNacional().then(() => testNormalST());
