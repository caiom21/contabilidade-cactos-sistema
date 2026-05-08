"use client";

import { useState, memo, useCallback } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { ExtractionReviewModal, type ExtractedData } from "./ExtractionReviewModal";
import { DocumentRow } from "./DocumentRow";

interface DocumentListProps {
  documents: any[];
  isLoading?: boolean;
  selected: string[];
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onDelete?: (id: string) => void;
}

export function DocumentList({
  documents,
  isLoading,
  selected,
  onToggleSelect,
  onToggleAll,
  onDelete,
}: DocumentListProps) {
  const queryClient = useQueryClient();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewData, setReviewData] = useState<ExtractedData | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"OK" | "METADATA_MISMATCH" | "DUPLICATE">("OK");
  const [expectedCnpj, setExpectedCnpj] = useState<string>("");

  const allSelected = documents.length > 0 && selected.length === documents.length;

  const handleProcess = useCallback(async (id: string) => {
    const promise = fetch(`/api/documents/${id}/process`, { method: "POST" });
    toast.promise(promise, {
      loading: "Escaneando e verificando integridade...",
      success: async (res) => {
        const data = await res.json();
        queryClient.invalidateQueries({ queryKey: ["documents"] });

        if (data.reviewData) {
          setReviewData(data.reviewData);
          setReviewStatus(data.status);
          setExpectedCnpj(data.expectedCnpj);
          setReviewOpen(true);
        }

        return "Escaneamento concluído!";
      },
      error: (err) => `Erro: ${err.message || "Falha no escaneamento"}`,
    });
  }, [queryClient]);

  if (isLoading) {
    return (
      <div className="border border-border/40 rounded-2xl overflow-hidden bg-card/30 backdrop-blur-md">
        <div className="p-8 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border border-border/40 rounded-[2rem] overflow-hidden bg-card/30 backdrop-blur-md shadow-2xl shadow-black/5 animate-in fade-in duration-500">
        <Table>
          <TableHeader className="bg-white/[0.02]">
            <TableRow className="hover:bg-transparent border-border/40 h-14">
              <TableHead className="w-10 pl-6">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => onToggleAll()}
                  className="border-white/20 data-[state=checked]:bg-accent data-[state=checked]:border-accent"
                />
              </TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Documento</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Cliente / CNPJ</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Categoria</TableHead>
              <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Prazo</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Auditoria Fiscal</TableHead>
              <TableHead className="text-center font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Status</TableHead>
              <TableHead className="text-right pr-6 font-black text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <DocumentRow 
                key={doc.id} 
                doc={doc} 
                selected={selected.includes(doc.id)}
                onToggleSelect={onToggleSelect}
                onDelete={onDelete}
                onProcess={handleProcess}
              />
            ))}
            
            {documents.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="h-64 text-center">
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-20 h-20 rounded-[2rem] bg-accent/5 flex items-center justify-center mb-2">
                      <AlertCircle className="w-10 h-10 opacity-20 text-accent" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg font-black tracking-tight">Nenhum documento encontrado.</p>
                      <p className="text-sm text-muted-foreground/60 font-medium">Ajuste seus filtros ou faça um novo upload para começar.</p>
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ExtractionReviewModal
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        data={reviewData}
        status={reviewStatus}
        expectedCnpj={expectedCnpj}
        onConfirm={() => {
          setReviewOpen(false);
          toast.success("Extração confirmada pelo contador.");
        }}
      />
    </div>
  );
}

export const MemoizedDocumentList = memo(DocumentList);
