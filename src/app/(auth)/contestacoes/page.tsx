"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { FileText, Download, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface ContestationDraft {
  id: string;
  clientId: string;
  documentId: string;
  icmsDestacado: string;
  icmsCorreto: string;
  divergencia: string;
  status: string;
  createdAt: string;
  document: {
    fileName: string;
    nfeAccessKey: string | null;
    client: {
      nomeRazaoSocial: string;
    };
  };
}

export default function ContestacoesPage() {
  const [isGenerating, setIsGenerating] = useState(false);

  // 1. Fetch drafts
  const { data: drafts = [], isLoading, refetch } = useQuery<ContestationDraft[]>({
    queryKey: ["contestation-drafts"],
    queryFn: async () => {
      const res = await fetch("/api/contestation");
      if (!res.ok) throw new Error("Erro ao carregar rascunhos");
      return res.json();
    },
  });

  // 2. Batch PDF Mutation
  const generateBatchPdf = async () => {
    if (drafts.length === 0) {
      toast.error("Nenhum rascunho disponível para gerar o PDF.");
      return;
    }

    setIsGenerating(true);
    try {
      // Group by clientId - the API requires a clientId
      // For simplicity in this initial version, we'll take the clientId of the first draft
      // A more robust version would allow selecting the client or generating for each client.
      const clientId = drafts[0].clientId;

      const res = await fetch("/api/contestation/batch-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Falha ao gerar PDF");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `contestacao-lote-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("PDF gerado e baixado com sucesso!");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Erro ao gerar PDF");
    } finally {
      setIsGenerating(false);
    }
  };

  const formatCurrency = (value: string) => {
    const val = Number(value) / 100;
    return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  return (
    <PageContainer
      title="Contestações"
      description="Gerenciamento de divergências fiscais e rascunhos de contestação."
      actions={
        <Button
          onClick={generateBatchPdf}
          disabled={isGenerating || drafts.length === 0}
          className="bg-accent text-accent-foreground hover:bg-accent/90"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          Gerar PDF em Lote
        </Button>
      }
    >
      <div className="grid gap-6">
        {/* Info Card */}
        <Card className="border-accent/20 bg-accent/5">
          <CardContent className="flex items-center gap-4 py-4">
            <div className="p-2 bg-accent/10 rounded-full text-accent">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Rascunhos Pendentes</p>
              <h3 className="text-2xl font-bold">{drafts.length}</h3>
            </div>
          </CardContent>
        </Card>

        {/* List */}
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Documento / NF-e</TableHead>
                <TableHead>Divergência</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : drafts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    Nenhum rascunho de contestação encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                drafts.map((draft) => (
                  <TableRow key={draft.id}>
                    <TableCell className="font-medium">
                      {draft.document.client.nomeRazaoSocial}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm">{draft.document.fileName}</span>
                        <span className="text-xs text-muted-foreground font-mono">
                          {draft.document.nfeAccessKey || "Chave não disponível"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-red-500 font-semibold">
                      {formatCurrency(draft.divergencia)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(draft.createdAt).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {draft.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        Visualizar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </PageContainer>
  );
}
