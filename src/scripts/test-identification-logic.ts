import { PernambucoTaxEngine } from '../tax-engine/pernambuco-tax-engine';
import { TaxEngineInput } from '../tax-engine/types';

async function test() {
  console.log("--- Testing Identification Logic (v12.1) ---");

  const common = {
    clientId: "00000000-0000-0000-0000-000000000000",
    documentId: "test-doc",
    fiscalType: "NFE" as const,
    dataEmissao: new Date(),
    ufOrigem: "SP",
    ufDestino: "PE",
    regimeTributario: "REGIME_NORMAL" as const,
    finalidadeCompra: "REVENDA" as const,
    ncm: "61091000",
    valorMercadoria: 10000n, // R$ 100,00
    icmsXml: 700n, // 7% origin
  };

  // Case 1: Outbound (tpNF=1)
  const inputOutbound: TaxEngineInput = {
    ...common,
    tpNF: 1,
    cfop: "5102",
  };
  const result1 = await PernambucoTaxEngine.calculate(inputOutbound);
  console.log("Case 1 (tpNF=1, CFOP 5102):", result1.icmsCalculado === common.icmsXml ? "SUCCESS (Ignored Inbound logic)" : "FAILED");

  // Case 2: Inbound (tpNF=0)
  const inputInbound: TaxEngineInput = {
    ...common,
    tpNF: 0,
    cfop: "2102",
  };
  const result2 = await PernambucoTaxEngine.calculate(inputInbound);
  console.log("Case 2 (tpNF=0, CFOP 2102):", result2.icmsCalculado > 0n ? `SUCCESS (Calculated: ${result2.icmsCalculado})` : "FAILED");

  // Case 3: Conflicting (tpNF=1, but CFOP=2102) -> Should be Outbound because tpNF=1
  const inputConflict1: TaxEngineInput = {
    ...common,
    tpNF: 1,
    cfop: "2102",
  };
  const result3 = await PernambucoTaxEngine.calculate(inputConflict1);
  console.log("Case 3 (Conflict tpNF=1, CFOP 2102):", result3.icmsCalculado === common.icmsXml ? "SUCCESS (Prioritized tpNF=1)" : "FAILED");

  // Case 4: No tpNF, but CFOP=5102 -> Should be Outbound
  const inputNoTpNF: TaxEngineInput = {
    ...common,
    tpNF: undefined,
    cfop: "5102",
  };
  const result4 = await PernambucoTaxEngine.calculate(inputNoTpNF);
  console.log("Case 4 (No tpNF, CFOP 5102):", result4.icmsCalculado === common.icmsXml ? "SUCCESS (Identified by CFOP)" : "FAILED");
}

test().catch(console.error);
