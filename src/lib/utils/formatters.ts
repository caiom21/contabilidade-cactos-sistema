import { format, formatDistanceToNow, isPast, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
export { formatCNPJ, stripCNPJ } from "@/lib/utils/cnpj";


// ─── Date Formatters ───────────────────────────────────────────

/** Format as dd/MM/yyyy (Brazilian date) */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "dd/MM/yyyy", { locale: ptBR });
}

/** Format as MM/yyyy (competência) */
export function formatCompetencia(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "MM/yyyy", { locale: ptBR });
}

/** Format as dd/MM/yyyy HH:mm */
export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "dd/MM/yyyy HH:mm", { locale: ptBR });
}

/** Returns a human-readable relative time (e.g. "há 2 dias", "em 3 dias") */
export function formatRelative(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return formatDistanceToNow(new Date(date), { locale: ptBR, addSuffix: true });
}

/** Days until due date. Negative if past. */
export function dueDaysFromNow(date: Date | string | null | undefined): number | null {
  if (!date) return null;
  return differenceInDays(new Date(date), new Date());
}

/** True if date is in the past */
export function isExpired(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  return isPast(new Date(date));
}

// ─── File Formatters ───────────────────────────────────────────

/** Format file size to human-readable (e.g. 2.3 MB) */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ─── Number Formatters ─────────────────────────────────────────

/** Format as Brazilian currency BRL */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

// ─── Name Formatters ───────────────────────────────────────────

/** Returns user initials (max 2 chars) for avatars */
export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
}
