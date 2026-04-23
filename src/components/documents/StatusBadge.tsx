import { Badge } from "@/components/ui/badge";
import type { DocumentStatus } from "@prisma/client";

const STATUS_CONFIG: Record<
  DocumentStatus,
  { label: string; variant: "success" | "warning" | "info" | "error" | "outline" }
> = {
  PENDENTE: { label: "Pendente", variant: "warning" },
  PROCESSANDO: { label: "Processando", variant: "info" },
  CONCLUIDO: { label: "Concluído", variant: "success" },
  VENCIDO: { label: "Vencido", variant: "error" },
  SCANNING: { label: "Escaneando", variant: "info" },
  VIRUS_DETECTED: { label: "Vírus Detectado", variant: "error" },
  METADATA_MISMATCH: { label: "CNPJ Divergente", variant: "error" },
};

interface StatusBadgeProps {
  status: DocumentStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, variant: "outline" };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
