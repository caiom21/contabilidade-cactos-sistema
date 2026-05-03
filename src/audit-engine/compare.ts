import { CalculationResult } from '@/lib/calculations/tax-engine';
import { AuditResult, EconetResult } from './types';

/** Limiar de contestação: R$ 100,00 = 10.000 centavos */
const CONTESTATION_THRESHOLD = 10_000n;

export function calcDivergencia(
  icmsXml:      bigint,
  engineOutput: CalculationResult,
  econetData:   EconetResult,
  documentId:   string,
): AuditResult {
  const icmsCalculado = engineOutput.calculatedTax;
  const divergencia   = icmsCalculado > icmsXml
    ? icmsCalculado - icmsXml
    : icmsXml - icmsCalculado;

  const needsContestation = divergencia > CONTESTATION_THRESHOLD;

  const status: AuditResult['status'] = needsContestation ? 'divergent' : 'ok';

  return {
    documentId,
    status,
    icmsXml,
    icmsCalculado,
    divergenciaCentavos: divergencia,
    needsContestation,
    econetData,
    warnings:   (engineOutput as any).warnings || [],
    auditedAt:  new Date(),
  };
}
