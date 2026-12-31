"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Download, Calculator, FileText, ChevronLeft, ChevronRight, X } from "lucide-react";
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
import { usePermissions } from "@/hooks/usePermissions";
import Link from "next/link";

// @since v4.1 — Imports for the Fiscal Conference Report
import { useConferenceReport } from "@/hooks/useConferenceReport";
import { ConferenceReportStatus } from "@/components/documents/ConferenceReportStatus";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export default function DocumentosPage() {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const { filters, setPage } = useFiltersStore();
  const { setSelectionModeActive } = useUIStore();
  const queryClient = useQueryClient();
  const { isManager } = usePermissions();
  const canDelete = isManager;

  // @since v4.1 — Hook for Fiscal Conference Report
  const {
    generateReport,
    loading,
    status,
    pdfUrl,
    errorMessage,
    totalXmls,
    reset,
  } = useConferenceReport();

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
      description="Central de inteligência fiscal e auditoria"
      actions={
        <Button
          onClick={() => setUploadOpen(true)}
          className="h-11 px-6 bg-accent text-accent-foreground hover:bg-accent/90 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-accent/10 group transition-all"
          id="new-upload-btn"
        >
          <Plus className="w-4 h-4 mr-2 transition-transform group-hover:scale-110" aria-hidden="true" />
          Novo Upload
        </Button>
      }
    >
      <DocumentsHeader />

      {/* Floating Selection Toolbar (Premium Edition) */}
      <div className={cn(
        "fixed bottom-4 left-3 right-3 z-50 max-w-[calc(100vw-1.5rem)] transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] sm:bottom-10 sm:left-1/2 sm:right-auto sm:-translate-x-1/2",
        selected.length > 0 ? "translate-y-0 opacity-100" : "translate-y-20 opacity-0 pointer-events-none"
      )}>
        <div className="flex max-w-full flex-wrap items-center justify-center gap-3 rounded-3xl border border-accent/30 bg-background/90 px-3 py-3 shadow-[0_30px_60px_-15px_rgba(16,185,129,0.3)] backdrop-blur-3xl sm:gap-8 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 rounded-2xl bg-accent flex items-center justify-center text-accent-foreground font-black text-sm shadow-lg shadow-accent/20 animate-in zoom-in-50 duration-300">
              {selected.length}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-widest text-accent">Selecionado{selected.length > 1 ? "s" : ""}</span>
              <span className="hidden text-[10px] font-bold tracking-tight text-muted-foreground/60 sm:inline">Pronto para operação em lote</span>
            </div>
          </div>
          
          <div className="hidden h-10 w-px bg-border/40 sm:block" />
          
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {/* @since v4.1 — Fiscal Conference Report Button & Popover Selection */}
            <Popover>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    disabled={loading}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-border/40 bg-background/50 px-3 text-[10px] font-black uppercase tracking-widest transition-all hover:bg-accent/10 hover:text-accent sm:h-11 sm:px-6"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    Conferência Fiscal
                  </button>
                }
              />
              <PopoverContent 
                className="w-56 p-4 rounded-2xl border border-border bg-popover/90 backdrop-blur-xl shadow-xl space-y-3 z-[100]" 
                align="center" 
                side="top"
                sideOffset={8}
              >
                <div className="space-y-1">
                  <h4 className="text-xs font-black uppercase tracking-wider text-foreground">Estado Destino</h4>
                  <p className="text-[10px] text-muted-foreground">Selecione o estado para aplicação das alíquotas fiscais e decretos.</p>
                </div>
                <div className="grid gap-1.5 pt-1">
                  <Button 
                    size="sm"
                    variant="ghost"
                    className="justify-start h-9 text-xs rounded-xl font-bold hover:bg-accent hover:text-accent-foreground text-foreground gap-2"
                    onClick={() => {
                      generateReport(selected, "PE");
                    }}
                  >
                    🚀 Pernambuco (PE)
                  </Button>
                  <Button 
                    size="sm"
                    variant="ghost"
                    className="justify-start h-9 text-xs rounded-xl font-bold hover:bg-accent hover:text-accent-foreground text-foreground gap-2"
                    onClick={() => {
                      generateReport(selected, "AL"); // Uses default fallback chain
                    }}
                  >
                    🇧🇷 Outro Estado (Modal 18%)
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Button 
              variant="outline" 
              size="sm" 
              className="h-10 rounded-2xl border-border/40 bg-background/50 px-3 text-[10px] font-black uppercase tracking-widest transition-all hover:bg-accent/10 hover:text-accent sm:h-11 sm:px-6"
              onClick={handleBatchDownload}
            >
              <Download className="w-4 h-4 mr-2" />
              ZIP
            </Button>

            <Button 
              variant="ghost" 
              size="sm" 
              className="h-11 px-4 rounded-2xl text-muted-foreground/40 hover:text-destructive font-black text-[10px] uppercase tracking-widest transition-all"
              onClick={() => setSelected([])}
            >
              <X className="w-4 h-4 mr-1.5" />
              Limpar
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

      {/* Premium Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-6 mt-12 mb-8 animate-in fade-in slide-in-from-bottom-2 duration-1000">
          <Button
            variant="ghost"
            size="icon"
            disabled={filters.page <= 1}
            onClick={() => setPage(filters.page - 1)}
            className="h-12 w-12 rounded-2xl border border-border/40 hover:bg-accent/5 disabled:opacity-20 transition-all text-foreground"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent font-black text-xs">
              {filters.page}
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/30">de</span>
            <div className="w-10 h-10 rounded-xl bg-background/50 border border-border/40 flex items-center justify-center text-muted-foreground font-black text-xs">
              {pagination.totalPages}
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            disabled={filters.page >= pagination.totalPages}
            onClick={() => setPage(filters.page + 1)}
            className="h-12 w-12 rounded-2xl border border-border/40 hover:bg-accent/5 disabled:opacity-20 transition-all text-foreground"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      )}

      <UploadModal open={uploadOpen} onOpenChange={setUploadOpen} />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Excluir documento"
        description="Esta ação não pode ser desfeita. O documento será excluído permanentemente da base fiscal."
        confirmLabel="Excluir Permanentemente"
        onConfirm={() => { if (deleteId) deleteMutation.mutate(deleteId); }}
        isLoading={deleteMutation.isPending}
      />

      {/* Non-blocking status overlay for the conference report compilation */}
      <ConferenceReportStatus
        status={status}
        pdfUrl={pdfUrl}
        errorMessage={errorMessage}
        totalXmls={totalXmls}
        onClose={reset}
      />
    </PageContainer>
  );
}
