"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { format, addMinutes } from "date-fns";
import { toast } from "sonner";
import { acceptDemandSchema, AcceptDemandInput } from "@/lib/validations/demand";

interface AcceptDemandModalProps {
  demand: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AcceptDemandModal({ demand, isOpen, onClose, onSuccess }: AcceptDemandModalProps) {
  const [loading, setLoading] = useState(false);

  // Mínimo = agora + 15min
  const minDateTime = format(addMinutes(new Date(), 15), "yyyy-MM-dd'T'HH:mm");

  const { register, handleSubmit, formState: { errors } } = useForm<AcceptDemandInput>({
    resolver: zodResolver(acceptDemandSchema),
    defaultValues: {
      scheduledConclusion: format(addMinutes(new Date(), 60), "yyyy-MM-dd'T'HH:mm"),
      observation: "",
    }
  });

  const onSubmit = async (data: AcceptDemandInput) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/demands/${demand.id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledConclusion: data.scheduledConclusion,
          observation: data.observation
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Erro ao aceitar demanda");
      }

      toast.success("Demanda aceita com sucesso!");
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] bg-card/80 backdrop-blur-2xl border-white/10 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-500" />
            Aceitar Demanda
          </DialogTitle>
          <DialogDescription className="text-muted-foreground/70 font-medium">
            Ao aceitar esta demanda, você confirma que está ciente da responsabilidade e informa uma previsão de entrega.
          </DialogDescription>
        </DialogHeader>

        {/* Resumo da Demanda */}
        <div className="bg-white/[0.03] p-4 rounded-2xl border border-white/5 space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-accent/70">Resumo</p>
          <p className="text-sm font-bold text-foreground/90">{demand?.client?.nomeRazaoSocial}</p>
          <p className="text-xs text-muted-foreground line-clamp-2 italic">
            &quot;{demand?.description}&quot;
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-4">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="scheduledConclusion" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/70 flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-accent" /> Prazo de Conclusão Estimado
              </Label>
              <Input
                id="scheduledConclusion"
                type="datetime-local"
                min={minDateTime}
                {...register("scheduledConclusion")}
                className="bg-white/[0.03] border-white/10 focus:border-accent/40 rounded-xl font-medium"
              />
              {errors.scheduledConclusion && (
                <p className="text-[10px] text-red-500 font-bold uppercase tracking-wide">
                  {errors.scheduledConclusion.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="observation" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/70 flex items-center gap-2">
                Observação Inicial (Opcional)
              </Label>
              <Textarea
                id="observation"
                placeholder="Ex: Já iniciei a análise dos documentos..."
                {...register("observation")}
                className="bg-white/[0.03] border-white/10 focus:border-accent/40 rounded-xl min-h-[100px] resize-none text-sm font-medium"
              />
              {errors.observation && (
                <p className="text-[10px] text-red-500 font-bold uppercase tracking-wide">
                  {errors.observation.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="flex gap-3 sm:gap-0">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={onClose}
              className="text-[10px] font-black uppercase tracking-widest h-12 rounded-xl"
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={loading}
              className="bg-accent text-accent-foreground hover:bg-accent/90 text-[10px] font-black uppercase tracking-widest h-12 px-8 rounded-xl shadow-lg shadow-accent/20 transition-all active:scale-95 flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Confirmar e Aceitar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
