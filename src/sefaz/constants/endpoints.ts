const SEFAZ_ENDPOINTS = {
  PE: {
    producao:    'https://nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe',
    homologacao: 'https://hom.nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe',
  },
  SVRS: {
    producao:    'https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
    homologacao: 'https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
  },
  SVC_RS: {
    producao:    'https://nfe.sefazrs.rs.gov.br/ws/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx',
    homologacao: 'https://hom.nfe.sefazrs.rs.gov.br/ws/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx',
  },
} as const;

// UFs que dependem do SVRS nacional como autorizadora principal
const SVRS_UFS = new Set([
  'AC','AL','AM','AP','CE','DF','ES','GO','MA','MS',
  'MT','PA','PB','PI','RJ','RN','RO','RR','RS','SC','SE','TO',
]);

// UFs vinculadas à SVC-RS como contingência (Ato COTEPE 39/2012)
const SVC_RS_UFS = new Set([
  'AM','BA','CE','ES','GO','MA','MS','MT','PA','PE','PI','PR','RN',
]);

export const UF_CODIGO: Record<string, string> = {
  AC:'12', AL:'27', AM:'13', AP:'16', BA:'29', CE:'23', DF:'53',
  ES:'32', GO:'52', MA:'21', MG:'31', MS:'50', MT:'51', PA:'15',
  PB:'25', PE:'26', PI:'22', PR:'41', RJ:'33', RN:'24', RO:'11',
  RR:'14', RS:'43', SC:'42', SE:'28', SP:'35', TO:'17',
};

export const SOAP_ACTION =
  'http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse';

export function resolveEndpoint(uf: string, ambiente: 'producao' | 'homologacao'): string {
  // NFeDistribuicaoDFe é um serviço centralizado no Ambiente Nacional (AN / SVRS)
  // Independente da UF, a consulta de documentos destinados é feita via AN.
  return SEFAZ_ENDPOINTS.SVRS[ambiente];
}
