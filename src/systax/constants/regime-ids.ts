export const RegimeIds: Record<string, number> = {
  SIMPLES_NACIONAL: 1,
  LUCRO_PRESUMIDO: 2,
  LUCRO_REAL: 3,
  ISENTO: 4,
};

export function getSystaxRegimeId(regimeType: string | null | undefined): number {
  if (!regimeType) return RegimeIds.SIMPLES_NACIONAL; // Default fallback
  const mappedId = RegimeIds[regimeType.toUpperCase()];
  return mappedId || RegimeIds.SIMPLES_NACIONAL;
}
