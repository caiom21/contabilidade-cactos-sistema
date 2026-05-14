const SEFAZ_SERVICES = {
  DIST_DFE: {
    producao:    'https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
    homologacao: 'https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
  },
  RECEPCAO_EVENTO: {
    producao:    'https://www1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx',
    homologacao: 'https://hom1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx',
  }
} as const;

export const UF_CODIGO: Record<string, string> = {
  AC:'12', AL:'27', AM:'13', AP:'16', BA:'29', CE:'23', DF:'53',
  ES:'32', GO:'52', MA:'21', MG:'31', MS:'50', MT:'51', PA:'15',
  PB:'25', PE:'26', PI:'22', PR:'41', RJ:'33', RN:'24', RO:'11',
  RR:'14', RS:'43', SC:'42', SE:'28', SP:'35', TO:'17',
};

export const SOAP_ACTION_DIST = 'http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse';
export const SOAP_ACTION_EVENT = 'http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4/nfeRecepcaoEvento';

export function resolveEndpoint(
  service: keyof typeof SEFAZ_SERVICES, 
  ambiente: 'producao' | 'homologacao'
): string {
  return SEFAZ_SERVICES[service][ambiente];
}
