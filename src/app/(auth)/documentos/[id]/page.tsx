import { notFound } from "next/navigation";
import type { Metadata } from "next";
// prisma import moved inside components to avoid build errors
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentViewer } from "@/components/documents/DocumentViewer";
import { StatusBadge } from "@/components/documents/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime, formatFileSize } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Download, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { InternalAuditPanel } from "@/components/documents/InternalAuditPanel";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  
  // v6.0 — Validação de UUID p/ evitar crash no Prisma
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) return { title: "Documento Não Encontrado" };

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
  
  // v6.0 — Validação de UUID p/ evitar crash no Prisma
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) notFound();

  const { prisma } = await import("@/lib/db");
  const doc = await prisma.document.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, nomeRazaoSocial: true, cnpj: true } },
      uploadedBy: { select: { id: true, name: true } },
      fiscalCalculations: {
        orderBy: { version: 'desc' },
        take: 1
      }
    },
  });

  if (!doc) notFound();

  // v4.0 — Buscar histórico de versões
  const rootId = doc.versionOf || doc.id;
  const versions = await prisma.document.findMany({
    where: {
      OR: [
        { id: rootId },
        { versionOf: rootId }
      ]
    },
    orderBy: { versionNumber: "desc" },
    select: { id: true, versionNumber: true, createdAt: true, fileName: true }
  });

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
          <DocumentViewer
            documentId={doc.id}
            fileName={doc.fileName}
            mimeType={doc.mimeType}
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
                  {doc.tags.map((tag: string) => (
                    <Badge key={tag} variant="outline">{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Auditoria Fiscal v11.3 — Despachante Automático */}
          <InternalAuditPanel 
            documentId={doc.id} 
            initialCalculation={doc.fiscalCalculations?.[0]} 
            auditStatus={doc.auditStatus}
          />

          {/* Versions History */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="font-semibold flex items-center gap-2">
              <Link href="#" className="hover:text-accent">Histórico de Versões</Link>
              <Badge variant="secondary" className="px-1.5 py-0 min-w-5 h-5 flex items-center justify-center">
                {versions.length}
              </Badge>
            </h2>
            <div className="space-y-3">
              {versions.map((v) => (
                <Link
                  key={v.id}
                  href={`/documentos/${v.id}`}
                  className={cn(
                    "block p-3 rounded-lg border transition-all text-sm",
                    v.id === doc.id 
                      ? "border-accent bg-accent/5 ring-1 ring-accent/20" 
                      : "border-border hover:border-accent/40 hover:bg-muted"
                  )}
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className={cn(
                      "font-semibold",
                      v.id === doc.id ? "text-accent" : "text-foreground"
                    )}>
                      Versão {v.versionNumber}
                    </span>
                    <span className="text-[10px] text-muted-foreground uppercase opacity-70">
                      {formatDate(v.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-1">{v.fileName}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
