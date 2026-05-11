import { NFeDistributionParams, NFeDistributionResult } from '../entities/nfe-document.entity';

export interface NFeDistributionProvider {
  /**
   * Consome o WebService de Distribuição de DF-e da SEFAZ.
   * @param params Parâmetros de consulta (CNPJ, UF, ultNSU, Ambiente)
   * @param certificate Contexto do certificado decriptado
   */
  fetchDistribution(
    params: NFeDistributionParams,
    certificate: { pfx: Buffer; password: string }
  ): Promise<NFeDistributionResult>;
}
