"use client";

import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Upload, X, FileText, Check, Loader2, Cloud, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryTreeSelect } from "@/components/categories/CategoryTreeSelect";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatFileSize } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";

const ALLOWED_TYPES = ["application/pdf", "text/xml", "application/xml", "image/jpeg", "image/png"];
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

const schema = z.object({
  clientId: z.string().min(1, "Selecione um cliente"),
  categoryId: z.string().min(1, "Selecione uma categoria"),
  dueDate: z.string().optional(),
  competencia: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface UploadFile {
  file: File;
  id: string;
  progress: number;
  status: "idle" | "uploading" | "done" | "error";
}

interface UploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadModal({ open, onOpenChange }: UploadModalProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<{ requiredMetadata?: unknown } | null>(null);
  const [extraMetadata, setExtraMetadata] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const { data: clients } = useQuery<{ id: string; nomeRazaoSocial: string }[]>({
    queryKey: ["clients-select"],
    queryFn: () => fetch("/api/clients").then((r) => r.json()),
    staleTime: 5 * 60 * 1000,
  });

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const valid = Array.from(newFiles)
      .filter((f) => ALLOWED_TYPES.includes(f.type) && f.size <= MAX_SIZE)
      .map((f) => ({
        file: f,
        id: Math.random().toString(36).slice(2),
        progress: 0,
        status: "idle" as const,
      }));
    if (valid.length < Array.from(newFiles).length) {
      toast.error("Alguns arquivos foram ignorados (formato ou tamanho inválido)");
    }
    setFiles((prev) => [...prev, ...valid]);
  }, []);

  const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  // Extrair campos dinâmicos da categoria
  const requiredFields: string[] = (() => {
    if (!selectedCategory?.requiredMetadata) return [];
    const meta = selectedCategory.requiredMetadata as { fields?: string[] };
    return meta.fields || [];
  })();

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      for (const uf of files) {
        setFiles((prev) =>
          prev.map((f) => (f.id === uf.id ? { ...f, status: "uploading", progress: 30 } : f))
        );
        const res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: uf.file.name,
            fileSize: uf.file.size,
            mimeType: uf.file.type,
            storagePath: `uploads/${uf.file.name}`,
            clientId: values.clientId,
            categoryId: values.categoryId,
            documentType: "OUTROS", // Deprecated, kept for compatibility
            dueDate: values.dueDate || null,
            competencia: values.competencia ? new Date(values.competencia + "-01") : null,
            extraMetadata: Object.keys(extraMetadata).length > 0 ? extraMetadata : {},
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          if (res.status === 409) {
            toast.warning(err.message || "Documento duplicado detectado");
            setFiles((prev) =>
              prev.map((f) => (f.id === uf.id ? { ...f, status: "error" } : f))
            );
            continue;
          }
          throw new Error(`Erro ao enviar ${uf.file.name}`);
        }
        setFiles((prev) =>
          prev.map((f) => (f.id === uf.id ? { ...f, status: "done", progress: 100 } : f))
        );
      }
    },
    onSuccess: () => {
      toast.success("Documentos enviados com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      onOpenChange(false);
      setFiles([]);
      setExtraMetadata({});
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle id="upload-modal-title">Novo Upload de Documento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-5">
          {/* Drop zone */}
          <div
            role="region"
            aria-label="Área de upload"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-dashed transition-colors",
              dragging
                ? "border-accent bg-accent/5"
                : "border-border hover:border-accent/50 hover:bg-muted/50"
            )}
          >
            <Cloud className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
            <div className="text-center">
              <p className="font-medium">Arraste arquivos aqui</p>
              <p className="text-sm text-muted-foreground">ou</p>
            </div>
            <label htmlFor="file-input">
              <Button type="button" variant="outline" size="sm" render={<span />}>
                Selecionar Arquivos
              </Button>
              <input
                id="file-input"
                type="file"
                multiple
                accept=".pdf,.xml,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={(e) => e.target.files && addFiles(e.target.files)}
              />
            </label>
            <p className="text-xs text-muted-foreground">PDF, XML, JPG, PNG · Máximo 10MB por arquivo</p>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <ul className="space-y-2">
              {files.map((uf) => (
                <li key={uf.id} className="flex items-center gap-3 p-2 rounded-lg border border-border">
                  <FileText className="w-5 h-5 text-muted-foreground shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{uf.file.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(uf.file.size)}</p>
                    {uf.status === "uploading" && (
                      <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-accent transition-all duration-300 rounded-full"
                          style={{ width: `${uf.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                  {uf.status === "done" ? (
                    <Check className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                  ) : uf.status === "error" ? (
                    <AlertTriangle className="w-4 h-4 text-destructive shrink-0" aria-hidden="true" />
                  ) : uf.status === "uploading" ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 h-6 w-6"
                      aria-label={`Remover ${uf.file.name}`}
                      onClick={() => removeFile(uf.id)}
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Metadata */}
          <div className="space-y-3">
            <div>
              <Label htmlFor="upload-client">Cliente *</Label>
              <Select onValueChange={(v: string | null) => v && setValue("clientId", v)}>
                <SelectTrigger id="upload-client" className="mt-1.5">
                  <SelectValue placeholder="Selecionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nomeRazaoSocial}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.clientId && <p className="text-xs text-destructive mt-1">{errors.clientId.message}</p>}
            </div>

            {/* v5.0 — Seleção de Categoria Hierárquica */}
            <div>
              <Label>Categoria *</Label>
              <CategoryTreeSelect
                value={watch("categoryId")}
                onChange={(id, cat) => {
                  setValue("categoryId", id);
                  setSelectedCategory(cat);
                  setExtraMetadata({});
                }}
                className="mt-1.5"
              />
              {errors.categoryId && <p className="text-xs text-destructive mt-1">{errors.categoryId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="upload-comp">Competência</Label>
                <input
                  id="upload-comp"
                  type="month"
                  {...register("competencia")}
                  className="mt-1.5 w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <Label htmlFor="upload-due">Vencimento</Label>
                <input
                  id="upload-due"
                  type="date"
                  {...register("dueDate")}
                  className="mt-1.5 w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            {/* v5.0 — Campos dinâmicos de extra_metadata */}
            {requiredFields.length > 0 && (
              <div className="space-y-2 p-3 rounded-lg bg-accent/5 border border-accent/10">
                <p className="text-xs font-semibold text-accent">Dados adicionais da categoria:</p>
                {requiredFields.map((field) => (
                  <div key={field}>
                    <Label htmlFor={`meta-${field}`} className="text-xs capitalize">
                      {field.replace(/_/g, " ")}
                    </Label>
                    <input
                      id={`meta-${field}`}
                      type="text"
                      value={extraMetadata[field] || ""}
                      onChange={(e) =>
                        setExtraMetadata((prev) => ({ ...prev, [field]: e.target.value }))
                      }
                      className="mt-1 w-full h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} id="upload-cancel-btn">
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={files.length === 0 || mutation.isPending}
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              id="upload-submit-btn"
              aria-busy={mutation.isPending}
            >
              {mutation.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Enviando...</>
              ) : (
                <><Upload className="w-4 h-4 mr-2" aria-hidden="true" /> Enviar</>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
