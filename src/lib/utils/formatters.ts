import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
export { formatCNPJ, stripCNPJ, validateCNPJ } from "./cnpj";

export function formatDate(date: string | Date | number | null | undefined): string {
  if (!date) return "N/A";
  try {
    return format(new Date(date), "dd/MM/yyyy", { locale: ptBR });
  } catch (e) {
    return "Data Inválida";
  }
}

export function formatDateTime(date: string | Date | number | null | undefined): string {
  if (!date) return "N/A";
  try {
    return format(new Date(date), "dd/MM/yyyy HH:mm", { locale: ptBR });
  } catch (e) {
    return "Data Inválida";
  }
}

export function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + (parts[parts.length - 1][0] || "")).toUpperCase();
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export function dueDaysFromNow(date: string | Date | number | null | undefined): number | null {
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(date);
  due.setHours(0, 0, 0, 0);
  const diffTime = due.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export { formatBytes as formatFileSize };
