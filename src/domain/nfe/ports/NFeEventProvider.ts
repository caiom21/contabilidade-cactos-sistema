export interface NFeEventParams {
  cnpj: string;
  uf: string;
  accessKey: string;
  sequenceNumber: number;
  tpEvento: '210200' | '210210' | '210220' | '210240'; // Confirmação, Ciência, Desconhecimento, Operação não Realizada
  ambiente: 1 | 2;
}

export interface NFeEventResult {
  cStat: string;
  xMotivo: string;
  nProt?: string;
  dhRegEvento?: string;
}

export interface NFeEventProvider {
  sendEvent(
    params: NFeEventParams,
    certificate: { pfx: Buffer; password: string }
  ): Promise<NFeEventResult>;
}
