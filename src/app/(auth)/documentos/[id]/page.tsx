import { notFound } from "next/navigation";
import type { Metadata } from "next";
// prisma import moved inside components to avoid build errors
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentPreview } from "@/components/documents/DocumentPreview";
import { StatusBadge } from "@/components/documents/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime, formatFileSize } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Download, ArrowLeft } from "lucide-react";
import Link from "next/link";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { prisma } = await import("@/lib/db");
  const doc = await prisma.document.findUnique({ where: { id } });
  return { title: doc?.fileName ?? "Documento" };
}

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { prisma } = await import("@/lib/db");
  const doc = await prisma.document.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } },
      uploadedBy: { select: { id: true, name: true } },
    },
  });

  if (!doc) notFound();

  const TYPE_LABELS: Record<string, string> = {
    FGTS: "FGTS",
    NF: "NF-e",
    ICMS: "ICMS",
    CERT: "Certidão",
    OUTROS: "Outros",
  };

  return (
    <PageContainer
      title={doc.fileName}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" render={<Link href="/documentos" />} id="back-btn">
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" /> Voltar
          </Button>
          <Button
            className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
            id="download-btn"
          >
            <Download className="w-4 h-4 mr-1.5" aria-hidden="true" /> Baixar
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Preview */}
        <div className="lg:col-span-2">
          <DocumentPreview
            storagePath={doc.storagePath}
            mimeType={doc.mimeType}
            fileName={doc.fileName}
          />
        </div>

        {/* Metadata */}
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Detalhes</h2>
              <StatusBadge status={doc.status} />
            </div>

            {[
              { label: "Tipo", value: TYPE_LABELS[doc.documentType] },
              { label: "Cliente", value: doc.client.nomeRazaoSocial },
              { label: "Tamanho", value: formatFileSize(doc.fileSize) },
              { label: "Vencimento", value: formatDate(doc.dueDate) },
              { label: "Competência", value: doc.competencia ? formatDate(doc.competencia) : "—" },
              { label: "Enviado por", value: doc.uploadedBy.name },
              { label: "Enviado em", value: formatDateTime(doc.createdAt) },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
                <p className="text-sm mt-0.5">{value}</p>
              </div>
            ))}

            {doc.tags.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Tags</p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {doc.tags.map((tag) => (
                    <Badge key={tag} variant="outline">{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
