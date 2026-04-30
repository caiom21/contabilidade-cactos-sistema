import { prisma } from '@/lib/db';
import { AuditResult } from './types';
import { formatMoney } from '@/lib/utils/money';

export async function generateContestationDraft(
  audit: AuditResult,
  meta:  Record<string, unknown>,
  clientId: string,
) {
  const chave     = (meta.nfe_access_key as string) || (meta.access_key as string) || 'Não informada';
  const emitente  = (meta.emitente_cnpj  as string) || 'Não informado';
  const dhEmi     = (meta.emissao_at     as string) || new Date().toISOString();
  const fundamento = audit.econetData?.fundamentoLegal
    ?? 'LC 87/1996 e legislação estadual vigente';

  const texto = `
CONTESTAÇÃO TÉCNICA DE ICMS — NOTA FISCAL ELETRÔNICA

Prezados,

Manifestamos formalmente nossa discordância quanto ao valor de ICMS
destacado na Nota Fiscal Eletrônica abaixo identificada, com fundamento
na legislação tributária vigente.

DADOS DA OPERAÇÃO
  Emitente (CNPJ):       ${emitente}
  Chave de Acesso NF-e:  ${chave}
  Data de Emissão:       ${dhEmi}
  Estado de Destino:     ${audit.econetData?.uf ?? 'PE'}

DIVERGÊNCIA IDENTIFICADA
  Valor de ICMS na NF:        ${formatMoney(Number(audit.icmsXml))}
  Valor de ICMS correto:       ${formatMoney(Number(audit.icmsCalculado))}
  Diferença apurada:           ${formatMoney(Number(audit.divergenciaCentavos))}

FUNDAMENTO LEGAL
  ${fundamento}

Solicitamos a emissão de nota fiscal complementar ou carta de correção
para regularização da divergência apontada, no prazo de 5 (cinco) dias úteis.

Atenciosamente,
[Assinatura do Responsável Contábil]
  `.trim();

  return prisma.contestationDraft.create({
    data: {
      documentId:      audit.documentId,
      clientId:        clientId,
      icmsDestacado:   audit.icmsXml,
      icmsCorreto:     audit.icmsCalculado,
      divergencia:     audit.divergenciaCentavos,
      fundamentoLegal: fundamento,
      textoRascunho:   texto,
      status:          'draft',
    },
  });
}
