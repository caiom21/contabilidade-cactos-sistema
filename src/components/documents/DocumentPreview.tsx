interface DocumentPreviewProps {
  storagePath: string;
  mimeType: string;
  fileName: string;
}

export function DocumentPreview({ storagePath, mimeType, fileName }: DocumentPreviewProps) {
  const isPDF = mimeType === "application/pdf";
  const isImage = mimeType.startsWith("image/");

  if (isPDF) {
    return (
      <div className="w-full h-[600px] rounded-xl overflow-hidden border border-border">
        <iframe
          src={storagePath}
          title={`Preview: ${fileName}`}
          className="w-full h-full"
          aria-label={`Visualização de ${fileName}`}
        />
      </div>
    );
  }

  if (isImage) {
    return (
      <div className="flex items-center justify-center p-6 rounded-xl border border-border bg-muted/30">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={storagePath}
          alt={`Visualização de ${fileName}`}
          className="max-w-full max-h-[600px] rounded-lg object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 rounded-xl border border-border bg-muted/30">
      <p className="text-muted-foreground text-sm">
        Pré-visualização não disponível para este tipo de arquivo.
      </p>
      <a
        href={storagePath}
        download={fileName}
        className="text-sm font-medium text-accent hover:underline"
      >
        Baixar {fileName}
      </a>
    </div>
  );
}
