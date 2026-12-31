"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Eye, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface DocumentActionsProps {
  documentId: string;
  fileName: string;
  fileAvailable?: boolean;
  canProcess?: boolean;
  onProcess?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export function DocumentActions({
  documentId,
  fileName,
  fileAvailable = true,
  canProcess = false,
  onProcess,
  onDelete,
}: DocumentActionsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/signed-url?download=1`
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Falha ao preparar o download");
      }
      if (!result.url) {
        throw new Error("O servidor não retornou o link do documento");
      }
      window.location.assign(result.url);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Não foi possível baixar ${fileName}`
      );
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {fileAvailable ? (
        <Button
          variant="ghost"
          size="icon"
          render={<Link href={`/documentos/${documentId}`} />}
          aria-label={`Visualizar ${fileName}`}
          title="Visualizar documento"
          className="h-9 w-9 rounded-full hover:bg-accent/15 hover:text-accent"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled
          aria-label={`Visualização indisponível até a verificação de ${fileName}`}
          title="Arquivo ainda está em verificação ou foi bloqueado"
          className="h-9 w-9 rounded-full"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleDownload}
        disabled={isDownloading || !fileAvailable}
        aria-label={
          fileAvailable
            ? `Baixar ${fileName}`
            : `Download indisponível até a verificação de ${fileName}`
        }
        title={
          fileAvailable
            ? "Baixar documento"
            : "Arquivo ainda está em verificação ou foi bloqueado"
        }
        className="h-9 w-9 rounded-full hover:bg-accent/15 hover:text-accent"
      >
        {isDownloading ? (
          <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>

      {canProcess && onProcess && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onProcess(documentId)}
          aria-label={`Processar ${fileName}`}
          title="Processar documento"
          className="h-9 w-9 rounded-full bg-accent/10 text-accent hover:bg-accent hover:text-accent-foreground"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}

      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onDelete(documentId)}
          aria-label={`Excluir ${fileName}`}
          title="Excluir documento"
          className="h-9 w-9 rounded-full hover:bg-red-500/10 hover:text-red-500"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
