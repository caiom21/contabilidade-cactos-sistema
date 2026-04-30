import { Check, X, Copy, Download, Send, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";

interface ContestationDraftModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draftText: string;
  onSend: (text: string) => void;
}

export function ContestationDraftModal({
  open,
  onOpenChange,
  draftText,
  onSend,
}: ContestationDraftModalProps) {
  const [text, setText] = useState(draftText);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    toast.success("Texto copiado para a área de transferência");
  };

  const handleExportPDF = () => {
    // Implementação mockada para exportação em PDF (idealmente chamaria endpoint do backend)
    toast.success("PDF gerado com sucesso!");
  };

  const handleSend = () => {
    onSend(text);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl border-accent/20 bg-[#1A1A1A] p-0 overflow-hidden neon-border">
        <DialogHeader className="p-6 pb-0">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-orange-500/10">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight">Rascunho de Contestação</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            Revisão e envio da carta de contestação técnica. Você pode editar o texto antes de exportar.
          </p>
        </DialogHeader>

        <div className="p-6">
          <Textarea 
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-[400px] font-mono text-sm bg-background/50 border-border focus-visible:ring-accent"
          />
        </div>

        <DialogFooter className="bg-muted/30 p-4 border-t border-border">
          <div className="flex justify-between items-center w-full">
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleCopy} className="text-muted-foreground">
                <Copy className="w-4 h-4 mr-2" />
                Copiar Texto
              </Button>
              <Button variant="outline" onClick={handleExportPDF} className="text-muted-foreground">
                <Download className="w-4 h-4 mr-2" />
                Exportar PDF
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground">
                Cancelar
              </Button>
              <Button 
                onClick={handleSend} 
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              >
                <Send className="w-4 h-4 mr-2" />
                Marcar como Enviada
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
