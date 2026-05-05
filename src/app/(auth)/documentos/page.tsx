"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Download, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentList } from "@/components/documents/DocumentList";
import { DocumentsHeader } from "@/components/documents/DocumentsHeader";
import { UploadModal } from "@/components/documents/UploadModal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useFiltersStore } from "@/store/filters.store";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { useUIStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";
import Link from "next/link";

export default function DocumentosPage() {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const { filters, setPage } = useFiltersStore();
  const { setSelectionModeActive } = useUIStore();
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const role = session?.user?.role ?? "AUXILIARY";
  const canDelete = role === "ADMIN" || role === "ACCOUNTANT";

  const queryKey = ["documents", filters];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.clientId) params.set("clientId", filters.clientId);
      if (filters.documentType) params.set("documentType", filters.documentType);
      if (filters.status) params.set("status", filters.status);
      if (filters.categoryId) params.set("categoryId", filters.categoryId);
      if (filters.portfolioId) params.set("portfolioId", filters.portfolioId);
      params.set("page", String(filters.page));
      params.set("limit", String(filters.limit));
      const res = await fetch(`/api/documents?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar documentos");
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/documents/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Documento excluído");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      setDeleteId(null);
    },
    onError: () => toast.error("Erro ao excluir documento"),
  });

  const documents = data?.data ?? [];
  const pagination = data?.pagination;

  useEffect(() => {
    setSelectionModeActive(selected.length > 0);
  }, [selected.length, setSelectionModeActive]);

  function toggleSelect(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.length === documents.length ? [] : documents.map((d: any) => d.id)
    );
  }

  async function handleBatchDownload() {
    if (selected.length === 0) return;

    const promise = async () => {
      const res = await fetch("/api/documents/batch-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected }),
      });

      if (!res.ok) throw new Error("Erro ao baixar arquivos");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cactos_lote_${new Date().getTime()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    };

    toast.promise(promise(), {
      loading: "Gerando arquivo ZIP...",
      success: "Download iniciado!",
      error: "Falha ao gerar ZIP.",
    });
  }

  return (
    <PageContainer
      title="Documentos"
      description={pagination ? `${pagination.total} documentos` : undefined}
      actions={
        <Button
          onClick={() => setUploadOpen(true)}
          className="bg-primary text-primary-foreground hover:bg-primary/90 glow-sm"
          id="new-upload-btn"
        >
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          Novo Upload
        </Button>
      }
    >
      <DocumentsHeader />

      {/* Floating Selection Toolbar (Variant A) */}
      <div className={cn(
        "fixed bottom-8 left-1/2 -translate-x-1/2 z-50 transition-all duration-500 ease-out",
        selected.length > 0 ? "translate-y-0 opacity-100" : "translate-y-20 opacity-0 pointer-events-none"
      )}>
        <div className="glass rounded-2xl py-3 px-6 flex items-center gap-6 shadow-2xl border-primary/20 bg-background/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-black text-xs glow-sm">
              {selected.length}
            </div>
            <span className="text-sm font-bold tracking-tight">
              Item{selected.length > 1 ? "s" : ""} selecionado{selected.length > 1 ? "s" : ""}
            </span>
          </div>
          
          <div className="h-8 w-px bg-border" />
          
          <div className="flex items-center gap-2">
            <Button asChild className="bg-primary text-primary-foreground h-9 px-4 rounded-xl font-bold text-xs glow-sm hover:brightness-110 transition-all">
              <Link href={`/documentos/calculos?ids=${selected.join(",")}`} className="flex items-center gap-2">
                <Calculator className="w-4 h-4" />
                <span>Configurar Cálculo</span>
              </Link>
            </Button>
            
            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 rounded-xl border-border/50 bg-background/50 hover:bg-accent/10 hover:text-accent font-bold text-xs transition-all"
              onClick={handleBatchDownload}
            >
              <Download className="w-4 h-4 mr-1.5" />
              ZIP
            </Button>

            <Button 
              variant="ghost" 
              size="sm" 
              className="text-muted-foreground hover:text-destructive font-bold text-xs"
              onClick={() => setSelected([])}
            >
              Cancelar
            </Button>
          </div>
        </div>
      </div>

      <DocumentList
        documents={documents}
        isLoading={isLoading}
        selected={selected}
        onToggleSelect={toggleSelect}
        onToggleAll={toggleAll}
        onDelete={canDelete ? (id) => setDeleteId(id) : undefined}
      />

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page <= 1}
            onClick={() => setPage(filters.page - 1)}
            id="prev-page-btn"
          >
            ←
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {filters.page} de {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page >= pagination.totalPages}
            onClick={() => setPage(filters.page + 1)}
            id="next-page-btn"
          >
            →
          </Button>
        </div>
      )}

      <UploadModal open={uploadOpen} onOpenChange={setUploadOpen} />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Excluir documento"
        description="Esta ação não pode ser desfeita. O documento será excluído permanentemente."
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteId) deleteMutation.mutate(deleteId); }}
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
