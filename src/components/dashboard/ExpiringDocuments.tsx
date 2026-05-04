import Link from "next/link";
import { formatDate, dueDaysFromNow } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";

import { AdaptiveText } from "@/components/ui/AdaptiveText";

interface ExpiringDoc {
  id: string;
  fileName: string;
  dueDate: Date | string | null;
  documentType: string;
  client: { id: string; nomeRazaoSocial: string };
}

interface ExpiringDocumentsProps {
  documents: ExpiringDoc[];
}

function getStatusColor(daysLeft: number | null): string {
  if (daysLeft === null) return "text-muted-foreground";
  if (daysLeft < 0) return "text-destructive";
  if (daysLeft <= 3) return "text-yellow-600 dark:text-yellow-400";
  return "text-muted-foreground";
}

function getDayLabel(daysLeft: number | null): string {
  if (daysLeft === null) return "—";
  if (daysLeft < 0) return `Venceu há ${Math.abs(daysLeft)}d`;
  if (daysLeft === 0) return "Vence hoje";
  return `Vence em ${daysLeft}d`;
}

import { AlertCircle, Clock, Circle } from "lucide-react";

function StatusIndicator({ daysLeft }: { daysLeft: number | null }) {
  if (daysLeft === null) return <Circle className="w-3.5 h-3.5 text-muted-foreground" />;
  if (daysLeft < 0) return <AlertCircle className="w-3.5 h-3.5 text-destructive glow-sm" />;
  if (daysLeft <= 3) return <Clock className="w-3.5 h-3.5 text-yellow-500" />;
  return <Circle className="w-3.5 h-3.5 text-muted-foreground" />;
}

export function ExpiringDocuments({ documents }: ExpiringDocumentsProps) {
  if (documents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        Nenhum documento próximo do vencimento.
      </p>
    );
  }

  return (
    <ul className="space-y-3" role="list">
      {documents.map((doc) => {
        const daysLeft = dueDaysFromNow(doc.dueDate);
        return (
          <li key={doc.id}>
            <Link
              href={`/documentos/${doc.id}`}
              className="flex items-center justify-between gap-4 p-3 rounded-lg hover:bg-muted transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <StatusIndicator daysLeft={daysLeft} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate group-hover:text-accent transition-colors">
                    {doc.documentType} · {doc.client.nomeRazaoSocial}
                  </p>
                  <AdaptiveText
                    text={doc.fileName}
                    variant="middle"
                    tailChars={16}
                    bare
                    className="text-xs text-muted-foreground"
                  />
                </div>
              </div>
              <span className={cn("text-xs font-medium shrink-0", getStatusColor(daysLeft))}>
                {getDayLabel(daysLeft)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
