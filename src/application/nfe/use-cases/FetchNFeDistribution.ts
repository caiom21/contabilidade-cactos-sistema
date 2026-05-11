import { NFeDistributionProvider } from '../../../domain/nfe/ports/NFeDistributionProvider';
import { NFeDistributionParams, NFeDistributionResult } from '../../../domain/nfe/entities/nfe-document.entity';

export class FetchNFeDistribution {
  constructor(private readonly provider: NFeDistributionProvider) {}

  /**
   * Executa a busca de documentos fiscais na SEFAZ.
   */
  async execute(
    params: NFeDistributionParams,
    certificate: { pfx: Buffer; password: string }
  ): Promise<NFeDistributionResult> {
    
    // 1. Validação básica de entrada
    if (params.cnpj.length !== 14) {
      throw new Error('[UseCase] CNPJ deve ter 14 dígitos.');
    }

    // 2. Chamada ao provedor de infraestrutura
    const result = await this.provider.fetchDistribution(params, certificate);

    // 3. Lógica de negócio adicional (ex: filtrar documentos irrelevantes)
    // Aqui poderíamos adicionar regras de domínio específicas.

    return result;
  }
}
