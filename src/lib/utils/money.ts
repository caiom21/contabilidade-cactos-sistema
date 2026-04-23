import Decimal from "decimal.js";
import type { Role, User } from "@prisma/client";

type DecimalValue = string | number | bigint | any;

/**
 * Configuração global para precisão financeira
 */
// @ts-expect-error: Decimal static properties shadowing issue
Decimal.set({ precision: 20, rounding: 4 });

/**
 * Converte um valor (number, string ou Decimal) para centavos (BigInt).
 * @example toCents(10.5) -> 1050n
 */
export function toCents(value: DecimalValue): bigint {
  const d: any = new Decimal(value as any);
  // Multiplica por 100 e arredonda para o inteiro mais próximo antes de converter para BigInt
  return BigInt(d.mul(100).round().toFixed(0));
}

/**
 * Converte centavos (BigInt ou number) para um objeto Decimal.
 * @example fromCents(1050n) -> Decimal(10.5)
 */
export function fromCents(cents: bigint | number): any {
  const c = new Decimal(cents.toString());
  return c.div(100);
}

/**
 * Converte centavos para um número (float). 
 * Use apenas para exibição ou compatibilidade externa onde Decimal não é suportado.
 */
export function centsToDecimal(cents: bigint | number): any {
  return fromCents(cents);
}

export function centsToNumber(cents: bigint | number): number {
  return fromCents(cents).toNumber();
}

/**
 * Formata um valor em centavos para a moeda brasileira (BRL).
 */
export function formatMoney(cents: bigint | number): string {
  const value = centsToNumber(cents);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

/**
 * Helper para operações matemáticas seguras com centavos.
 * Retorna o resultado em centavos.
 */
export const Money = {
  add: (a: bigint, b: bigint): bigint => a + b,
  sub: (a: bigint, b: bigint): bigint => a - b,
  mul: (cents: bigint, factor: DecimalValue): bigint => {
    return toCents((fromCents(cents) as any).mul(factor as any));
  },
  div: (cents: bigint, factor: DecimalValue): bigint => {
    return toCents((fromCents(cents) as any).div(factor as any));
  },
  percentage: (cents: bigint, rate: DecimalValue): bigint => {
    const val = fromCents(cents);
    const dRate = (new Decimal(rate as any) as any).div(100);
    return toCents((val as any).mul(dRate));
  },
};
