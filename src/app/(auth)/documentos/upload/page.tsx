"use client";

import { useRouter } from "next/navigation";
import { UploadModal } from "@/components/documents/UploadModal";
import { PageContainer } from "@/components/layout/PageContainer";
import { Card } from "@/components/ui/card";
import { UploadCloud, FileText, ShieldCheck } from "lucide-react";

export default function DocumentUploadPage() {
  const router = useRouter();

  return (
    <PageContainer 
      title="Upload de Documentos" 
      description="Envie arquivos para processamento imediato"
    >
      <div className="max-w-3xl mx-auto py-10">
        <Card className="p-10 border-accent/20 bg-card/50 backdrop-blur-md relative overflow-hidden group">
          {/* Background Decoration */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent/5 rounded-full blur-3xl group-hover:bg-accent/10 transition-all duration-500" />
          
          <div className="flex flex-col items-center text-center gap-6 mb-10">
            <div className="w-16 h-16 rounded-2xl bg-accent shadow-lg shadow-accent/20 flex items-center justify-center animate-bounce-subtle">
              <UploadCloud className="w-8 h-8 text-[#1A1A1A]" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">Central de Processamento</h2>
              <p className="text-muted-foreground max-w-md mx-auto text-sm leading-relaxed">
                Arraste seus comprovantes, XMLs ou certidões abaixo. 
                Arquivos fiscais serão processados automaticamente pelo motor v6.0.
              </p>
            </div>

            <div className="flex gap-4">
              <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-muted-foreground tracking-widest bg-white/5 px-3 py-1 rounded-full border border-white/10">
                <FileText className="w-3 h-3 text-accent" /> Extração Ativa
              </div>
              <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-muted-foreground tracking-widest bg-white/5 px-3 py-1 rounded-full border border-white/10">
                <ShieldCheck className="w-3 h-3 text-success" /> Scan de Vírus
              </div>
            </div>
          </div>

          {/* 
              Usamos o UploadModal existente. 
              Como ele é um Dialog, ele abrirá imediatamente ao carregar esta página.
              Ao fechar ou salvar, redirecionamos para /documentos.
          */}
          <UploadModal 
            open={true} 
            onOpenChange={(open) => {
              if (!open) router.push("/documentos");
            }} 
          />
          
          <div className="text-center py-20 opacity-30 animate-pulse">
            <p className="text-sm font-mono tracking-tighter">ESTADO_AGUARDANDO_ARQUIVOS_UI_UPLOAD</p>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
