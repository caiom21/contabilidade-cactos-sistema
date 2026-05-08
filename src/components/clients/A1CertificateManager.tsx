"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ShieldCheck, Upload, Key, Loader2, FileKey } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils/formatters";
import type { DigitalCertificate } from "@prisma/client";

interface A1CertificateManagerProps {
  clientId: string;
  certificate: DigitalCertificate | null;
}

export function A1CertificateManager({ clientId, certificate }: A1CertificateManagerProps) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isExpired = certificate && new Date(certificate.expiryDate) < new Date();

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !password) return;

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("clientId", clientId);
      formData.append("certificate", file);
      formData.append("password", password);

      const res = await fetch("/api/onboarding/step2", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Erro ao vincular certificado.");
      }

      toast.success("Certificado A1 vinculado com sucesso!");
      setFile(null);
      setPassword("");
      setIsReplacing(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          {certificate && !isExpired ? (
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-destructive" />
          )}
          Certificado Digital A1
        </h3>
        {certificate && (
          <span className="text-xs text-muted-foreground uppercase tracking-wide">
            {isExpired ? "Expirado" : "Operante"}
          </span>
        )}
      </div>

      <div className="p-5">
        {certificate && !isReplacing ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground uppercase">Emitido para</p>
                <p className="text-sm font-medium mt-0.5">Certificado A1 Registrado</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase">Vencimento</p>
                <p className={`text-sm font-medium mt-0.5 ${isExpired ? "text-destructive" : ""}`}>
                  {formatDate(certificate.expiryDate)}
                </p>
              </div>
            </div>
            {isExpired && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                O certificado expirou. Atualize para continuar a sincronização.
              </div>
            )}
            <div className="pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsReplacing(true)}>
                <FileKey className="w-4 h-4 mr-2" />
                Substituir Certificado
              </Button>
            </div>
          </div>
        ) : (
          (!certificate || isReplacing) && (
            <div className="bg-amber-500/10 text-amber-600 dark:text-amber-400 text-sm p-3 rounded-md mb-4 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <p><strong>Atenção:</strong> {isReplacing ? "Você está substituindo o certificado atual." : "Nenhum certificado A1 registrado."} A sincronização automática de documentos e auditoria não funcionarão até que o certificado seja anexado.</p>
            </div>
          )
        )}

        {/* Upload Area (Shown if no certificate, or if user clicked replace) */}
        {(!certificate || isReplacing) && (
          <form onSubmit={handleUpload} className="space-y-4 mt-4">
            {!file ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm font-medium">Clique para selecionar o arquivo .pfx</p>
              </div>
            ) : (
              <div className="flex items-center gap-3 p-3 border border-border rounded-lg bg-muted/20">
                <FileKey className="w-6 h-6 text-emerald-500" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFile(null)}>Cancelar</Button>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept=".pfx"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) setFile(e.target.files[0]);
              }}
            />

            {file && (
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Senha do certificado"
                    className="w-full h-10 pl-9 pr-3 rounded-md border border-input bg-background text-sm"
                  />
                </div>
                <Button type="submit" disabled={isLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : "Vincular"}
                </Button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
