"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, ShieldCheck, QrCode, Copy, CheckCircle2 } from "lucide-react";
import Image from "next/image";

interface MFASetupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function MFASetupModal({ open, onOpenChange, onSuccess }: MFASetupModalProps) {
  const [step, setStep] = useState<"loading" | "setup" | "success">("loading");
  const [mfaData, setMfaData] = useState<{ secret: string; qrCode: string } | null>(null);
  const [token, setToken] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (open && step === "loading") {
      startSetup();
    }
  }, [open]);

  // Iniciar setup ao abrir
  const startSetup = async () => {
    setStep("loading");
    try {
      const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao iniciar MFA");
      setMfaData(data);
      setStep("setup");
    } catch (error: any) {
      toast.error(error.message);
      onOpenChange(false);
    }
  };

  const handleVerify = async () => {
    if (token.length !== 6) return;
    setIsVerifying(true);
    try {
      const res = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Token inválido");
      
      setStep("success");
      setTimeout(() => {
        onSuccess();
        onOpenChange(false);
      }, 2000);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const copySecret = () => {
    if (mfaData?.secret) {
      navigator.clipboard.writeText(mfaData.secret);
      toast.success("Código copiado!");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!isVerifying) onOpenChange(v); }}>
      <DialogContent 
        className="sm:max-w-[440px] bg-[#1A1A1A] border-border/50 overflow-hidden"
      >
        <DialogHeader className="pb-4 border-b border-white/5">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <ShieldCheck className="w-6 h-6 text-accent" />
            Configurar MFA
          </DialogTitle>
          <DialogDescription>
            Proteja sua conta com autenticação de dois fatores.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6">
          {step === "loading" && (
            <div className="flex flex-col items-center justify-center py-10 gap-4">
              <Loader2 className="w-10 h-10 animate-spin text-accent" />
              <p className="text-sm text-muted-foreground">Gerando chaves de segurança...</p>
            </div>
          )}

          {step === "setup" && mfaData && (
            <div className="space-y-6">
              {/* QR Code Container */}
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-white rounded-xl shadow-lg shadow-white/5">
                  <img src={mfaData.qrCode} alt="QR Code MFA" className="w-[180px] h-[180px]" />
                </div>
                <div className="text-center px-4">
                  <p className="text-sm font-medium mb-1">Escaneie o QR Code</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Use o Google Authenticator ou Authy para escanear a imagem acima.
                  </p>
                </div>
              </div>

              {/* Manual Entry */}
              <div className="px-4 py-3 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase font-bold text-muted-foreground mb-0.5 tracking-wider">Caminho Manual</p>
                  <code className="text-sm font-mono text-accent">{mfaData.secret}</code>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-white/10" onClick={copySecret}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>

              {/* Verification Input */}
              <div className="space-y-3 px-1 pt-2">
                <Label htmlFor="mfa-token" className="text-sm">Verificar código de 6 dígitos</Label>
                <div className="flex gap-2">
                  <Input
                    id="mfa-token"
                    placeholder="000000"
                    maxLength={6}
                    className="h-11 text-center font-mono text-xl tracking-[0.5em] bg-black/20 focus:border-accent"
                    value={token}
                    onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
                    onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                  />
                  <Button 
                    className="h-11 px-6 bg-accent text-[#1A1A1A] hover:bg-accent-dim font-bold" 
                    onClick={handleVerify}
                    disabled={token.length !== 6 || isVerifying}
                  >
                    {isVerifying ? <Loader2 className="w-5 h-5 animate-spin" /> : "UPDATE"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="flex flex-col items-center justify-center py-10 gap-4 text-center">
              <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mb-2">
                <CheckCircle2 className="w-10 h-10 text-success animate-in zoom-in-50 duration-300" />
              </div>
              <h3 className="text-lg font-bold text-foreground">MFA Ativado com Sucesso!</h3>
              <p className="text-sm text-muted-foreground max-w-[280px]">
                Sua conta agora está protegida por uma camada extra de segurança.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
