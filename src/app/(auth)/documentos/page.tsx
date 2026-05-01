"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentList } from "@/components/documents/DocumentList";
import { DocumentFilters } from "@/components/documents/DocumentFilters";
import { UploadModal } from "@/components/documents/UploadModal";
import { ControlTower } from "@/components/documents/ControlTower";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useFiltersStore } from "@/store/filters.store";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

export default function DocumentosPage() {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const { filters, setPage } = useFiltersStore();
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

  return (
    <PageContainer
      title="Documentos"
      description={pagination ? `${pagination.total} documentos` : undefined}
      actions={
        <Button
          onClick={() => setUploadOpen(true)}
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim glow-sm"
          id="new-upload-btn"
        >
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          Novo Upload
        </Button>
      }
    >
      <ControlTower />

      {selected.length > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-accent/10 border border-accent/20">
          <span className="text-sm font-medium">
            {selected.length} selecionado{selected.length > 1 ? "s" : ""}
          </span>
          <Button variant="outline" size="sm" id="download-selected-btn">
            <Download className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Baixar ZIP
          </Button>
        </div>
      )}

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
