import { IssTaxEngine } from '../src/tax-engine/iss-tax-engine';
import { TaxEngineInput } from '../src/tax-engine/types';

async function testIssEngine() {
  console.log('Testing IssTaxEngine...');
  
  const input: TaxEngineInput = {
    clientId: 'test-client',
    documentId: 'test-doc',
    fiscalType: 'NFSE',
    dataEmissao: new Date(),
    valorServico: 1000000n, // R$ 10.000,00
    issAliquotaBps: 500n,   // 5%
    issXml: 50000n,        // R$ 500,00
    regimeTributario: 'REGIME_NORMAL',
    finalidadeCompra: 'USO_CONSUMO',
    ufOrigem: 'PE',
    ufDestino: 'PE',
    // Missing retentions in XML
    vPisRetido: 0n,
    vCofinsRetido: 0n,
    vCsllRetido: 0n,
    vIrRetido: 0n,
  };

  const output = await IssTaxEngine.calculateUnified(input);
  console.log('Output:', JSON.stringify(output, (key, value) =>
    typeof value === 'bigint' ? value.toString() : value, 2));

  // Should have warnings about missing retentions
  const hasRetentionWarnings = output.warnings.some(w => w.includes('retido ausente'));
  console.log('Has Retention Warnings:', hasRetentionWarnings);
}

testIssEngine();
