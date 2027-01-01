"use client";

import { useState, useEffect, memo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  User,
  Clock,
  CheckCircle2,
  XCircle,
  History,
  MessageSquare,
  Layers,
  Loader2,
  Paperclip,
  Download,
  Upload,
} from "lucide-react";
import { DemandStatus, Role } from "@prisma/client";
import {
  formatDemandCode,
  getStatusColor,
  getStatusLabel,
} from "@/lib/utils/demand-utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "next-auth/react";
import { uploadDocument, DEMAND_ATTACHMENTS_BUCKET } from "@/lib/storage";
import { AcceptDemandModal } from "./AcceptDemandModal";
import {
  canPerformDemandAction,
  DemandAction,
} from "@/lib/utils/demand-permissions";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Info } from "lucide-react";

interface DemandDetailsModalProps {
  demandId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

// Memoized Internal Components for Performance
const SectionHeader = memo(
  ({ icon: Icon, title }: { icon: any; title: string }) => (
    <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70 flex items-center gap-2 mb-2">
      <Icon className="w-3 h-3 text-accent/70" /> {title}
    </h4>
  )
);
SectionHeader.displayName = "SectionHeader";

const QuickInfoItem = memo(
  ({
    label,
    icon: Icon,
    value,
  }: {
    label: string;
    icon: any;
    value: string;
  }) => (
    <div className="bg-white/[0.03] p-4 rounded-2xl border border-white/5 transition-all hover:bg-white/[0.05]">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground/60 mb-1.5 font-bold">
        {label}
      </p>
      <div className="flex items-center gap-2.5 font-bold text-xs tracking-tight">
        <Icon className="w-4 h-4 text-accent" />
        {value}
      </div>
    </div>
  )
);
QuickInfoItem.displayName = "QuickInfoItem";

export function DemandDetailsModal({
  demandId,
  isOpen,
  onClose,
  onUpdate,
}: DemandDetailsModalProps) {
  const [demand, setDemand] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState("");
  const [showNotesField, setShowNotesField] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<DemandStatus | null>(null);
  const [isAcceptModalOpen, setIsAcceptModalOpen] = useState(false);
  const { data: session } = useSession();

  const isAdmin =
    session?.user?.role === Role.MASTER ||
    session?.user?.role === Role.ADMIN ||
    session?.user?.role === Role.GERENTE;

  const checkPermission = useCallback(
    (action: DemandAction) => {
      if (!demand || !session?.user) return { allowed: false };

      const userAssignment = demand.assignees?.find(
        (a: any) => a.userId === session.user.id
      );

      return canPerformDemandAction(action, {
        status: demand.status,
        userRole: session.user.role as Role,
        isAssignee: !!userAssignment,
        hasAccepted: !!userAssignment?.acceptedAt,
      });
    },
    [demand, session?.user]
  );

  const fetchDemandDetails = useCallback(
    async (silent = false) => {
      if (!demandId) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/demands/${demandId}`);
        const data = await res.json();
        if (res.ok) setDemand(data);
      } catch (error) {
        toast.error("Erro ao carregar detalhes da demanda");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [demandId]
  );

  useEffect(() => {
    if (isOpen && demandId) {
      fetchDemandDetails();
    }
  }, [isOpen, demandId, fetchDemandDetails]);

  const handleStatusChange = useCallback(
    async (newStatus: DemandStatus, finalNotes?: string) => {
      try {
        const res = await fetch(`/api/demands/${demandId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: newStatus,
            notes: finalNotes || null,
          }),
        });

        if (res.ok) {
          toast.success("Status atualizado!");
          setNotes("");
          setShowNotesField(false);
          setPendingStatus(null);
          fetchDemandDetails();
          onUpdate();
        }
      } catch (error) {
        toast.error("Erro ao atualizar status");
      }
    },
    [demandId, fetchDemandDetails, onUpdate]
  );

  const initiateStatusChange = useCallback(
    (status: DemandStatus) => {
      if (status === DemandStatus.FINALIZADA) {
        setPendingStatus(status);
        setShowNotesField(true);
      } else {
        handleStatusChange(status);
      }
    },
    [handleStatusChange]
  );

  const [uploading, setUploading] = useState(false);

  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !demandId) return;

      setUploading(true);
      try {
        const storagePath = `demands/${demandId}/${Date.now()}-${file.name}`;
        await uploadDocument(storagePath, file, DEMAND_ATTACHMENTS_BUCKET);

        const res = await fetch(`/api/demands/${demandId}/attachments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            storagePath,
          }),
        });

        if (!res.ok) throw new Error("Erro ao registrar anexo");

        toast.success("Arquivo anexado com sucesso!");
        fetchDemandDetails(true);
        onUpdate();
      } catch (error) {
        console.error(error);
        toast.error("Erro ao fazer upload do arquivo");
      } finally {
        setUploading(false);
      }
    },
    [demandId, fetchDemandDetails]
  );

  if (!demand && !loading) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[650px] max-h-[90vh] overflow-y-auto bg-card/80 backdrop-blur-2xl border-white/10 p-0 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <div className="bg-gradient-to-b from-white/[0.05] to-transparent p-6 sm:p-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="w-12 h-12 rounded-full border-2 border-accent/20 border-t-accent animate-spin" />
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground animate-pulse">
                Carregando...
              </p>
            </div>
          ) : demand ? (
            <div className="space-y-8">
              <DialogHeader>
                <div className="flex justify-between items-center mb-4">
                  <span className="font-mono text-[11px] font-black text-accent tracking-[0.2em] px-3 py-1 bg-accent/10 rounded-full border border-accent/20">
                    {formatDemandCode(demand.code)}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "uppercase text-[10px] font-black tracking-[0.15em] px-4 py-1.5 border-none shadow-lg",
                      getStatusColor(demand.status),
                      demand.status === "ATRASADA" &&
                        "animate-pulse shadow-red-500/20"
                    )}
                  >
                    {getStatusLabel(demand.status)}
                  </Badge>
                </div>
                <DialogTitle className="text-3xl font-black tracking-tight leading-tight">
                  {demand.client.nomeRazaoSocial}
                </DialogTitle>
              </DialogHeader>

              {/* Quick Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <QuickInfoItem
                  label="Prazo Final"
                  icon={Calendar}
                  value={format(
                    new Date(demand.deadline),
                    "dd 'de' MMMM, yyyy 'às' HH:mm",
                    { locale: ptBR }
                  )}
                />
                <QuickInfoItem
                  label="Setor Responsável"
                  icon={Layers}
                  value={demand.sector.name}
                />
              </div>

              {/* Description */}
              <div className="space-y-3">
                <SectionHeader
                  icon={MessageSquare}
                  title="Descrição do Projeto"
                />
                <div className="bg-white/[0.02] p-5 rounded-2xl border border-white/5 text-sm leading-relaxed whitespace-pre-wrap font-medium text-foreground/90 shadow-inner">
                  {demand.description}
                </div>
              </div>

              {/* Responsibles */}
              <div className="space-y-3">
                <SectionHeader icon={User} title="Equipe Alocada" />
                <div className="flex flex-wrap gap-3">
                  {demand.assignees?.map((assignment: any) => (
                    <div
                      key={assignment.id}
                      className="flex items-center gap-3 bg-white/[0.03] pr-4 pl-1.5 py-1.5 rounded-full border border-white/10 hover:bg-white/[0.06] transition-colors group relative"
                    >
                      <div
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shadow-lg transition-all",
                          assignment.acceptedAt
                            ? "bg-gradient-to-br from-green-500 to-green-600 text-white shadow-green-500/20"
                            : "bg-gradient-to-br from-white/10 to-white/5 text-muted-foreground border border-white/10"
                        )}
                      >
                        {assignment.user.name.charAt(0)}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[12px] font-bold tracking-tight">
                          {assignment.user.name}
                        </span>
                        {assignment.acceptedAt ? (
                          <span className="text-[9px] font-black uppercase tracking-widest text-green-500/70">
                            Aceito
                          </span>
                        ) : (
                          <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40">
                            Pendente
                          </span>
                        )}
                      </div>

                      {assignment.scheduledConclusion && (
                        <div className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <div className="bg-accent/20 backdrop-blur-md p-1 rounded-lg border border-accent/30">
                                  <Info className="w-3 h-3 text-accent" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent className="bg-card/90 backdrop-blur-xl border-white/10 text-[10px] font-bold py-2">
                                Prazo previsto:{" "}
                                {format(
                                  new Date(assignment.scheduledConclusion),
                                  "dd/MM HH:mm"
                                )}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Accept Demand Call to Action */}
              {checkPermission("accept").allowed && (
                <div className="bg-accent/5 border border-accent/20 p-6 rounded-[2rem] flex flex-col items-center text-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
                  <div className="w-12 h-12 rounded-2xl bg-accent/10 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-accent" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-black uppercase tracking-widest text-accent">
                      Aceite Pendente
                    </p>
                    <p className="text-xs text-muted-foreground font-medium">
                      Você foi alocado nesta demanda. Confirme o aceite para
                      iniciar o trabalho.
                    </p>
                  </div>
                  <Button
                    onClick={() => setIsAcceptModalOpen(true)}
                    className="bg-accent text-accent-foreground hover:bg-accent/90 text-[10px] font-black uppercase tracking-widest h-11 px-8 rounded-xl shadow-xl shadow-accent/20 transition-all active:scale-95"
                  >
                    Aceitar Agora
                  </Button>
                </div>
              )}

              {/* Demand Attachments */}
              <div className="space-y-6 pt-8 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <SectionHeader icon={Paperclip} title="Arquivos de Apoio" />
                  {checkPermission("attach_file").allowed && (
                    <div className="relative">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-10 px-6 text-[10px] font-black uppercase tracking-widest gap-2.5 bg-accent/5 hover:bg-accent hover:text-accent-foreground border-accent/20 rounded-xl transition-all duration-300 shadow-lg shadow-accent/5 group"
                        disabled={uploading}
                      >
                        {uploading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4 transition-transform group-hover:scale-110" />
                        )}
                        Adicionar Anexo
                      </Button>
                      <input
                        type="file"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={handleFileUpload}
                        disabled={uploading}
                      />
                    </div>
                  )}
                  {!checkPermission("attach_file").allowed && (
                    <Badge
                      variant="outline"
                      className="text-[9px] opacity-30 border-dashed"
                    >
                      Upload Bloqueado
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {!demand.attachments || demand.attachments.length === 0 ? (
                    <div className="col-span-full py-12 text-center bg-white/[0.02] rounded-[2rem] border-2 border-dashed border-white/5 group hover:border-accent/20 transition-all duration-500">
                      <div className="w-16 h-16 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                        <Paperclip className="w-6 h-6 text-muted-foreground/30 group-hover:text-accent/40 transition-colors" />
                      </div>
                      <p className="text-[11px] text-muted-foreground/40 font-black uppercase tracking-widest">
                        Nenhum anexo encontrado
                      </p>
                    </div>
                  ) : (
                    demand.attachments.map((att: any) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/10 group hover:border-accent/40 hover:bg-white/[0.05] transition-all duration-500 shadow-sm overflow-hidden relative"
                      >
                        <div className="flex items-center gap-4 min-w-0 z-10">
                          <div className="w-11 h-11 rounded-xl bg-accent/10 flex items-center justify-center group-hover:bg-accent/20 transition-colors">
                            <Paperclip className="w-5 h-5 text-accent" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[13px] truncate font-bold tracking-tight text-foreground/90">
                              {att.fileName}
                            </span>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-muted-foreground/50 font-black tracking-widest uppercase">
                                {(att.fileSize / 1024).toFixed(1)} KB
                              </span>
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-10 w-10 rounded-xl hover:bg-accent/20 z-10 shrink-0"
                          render={
                            <a
                              href={`/api/demands/${demandId}/attachments/${att.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          }
                        >
                          <Download className="w-4 h-4 text-accent" />
                        </Button>
                        <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Status Actions */}
              <div className="space-y-4 pt-6 border-t border-white/5">
                <SectionHeader
                  icon={CheckCircle2}
                  title="Controle Operacional"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatusActionButton
                    label="Andamento"
                    color="yellow"
                    active={demand.status === "EM_ANDAMENTO"}
                    disabled={!checkPermission("change_status").allowed}
                    onClick={() =>
                      initiateStatusChange(DemandStatus.EM_ANDAMENTO)
                    }
                  />
                  <StatusActionButton
                    label="Aguardar"
                    color="orange"
                    active={demand.status === "AGUARDANDO"}
                    disabled={!checkPermission("change_status").allowed}
                    onClick={() =>
                      initiateStatusChange(DemandStatus.AGUARDANDO)
                    }
                  />
                  <StatusActionButton
                    label="Finalizar"
                    color="green"
                    active={demand.status === "FINALIZADA"}
                    disabled={!checkPermission("conclude").allowed}
                    onClick={() =>
                      initiateStatusChange(DemandStatus.FINALIZADA)
                    }
                  />
                  <StatusActionButton
                    label="Cancelar"
                    color="red"
                    active={demand.status === "CANCELADA"}
                    disabled={!checkPermission("cancel").allowed}
                    onClick={() => initiateStatusChange(DemandStatus.CANCELADA)}
                  />
                </div>

                {showNotesField && (
                  <div className="mt-6 p-6 rounded-2xl border border-accent/30 bg-accent/5 space-y-4 animate-in fade-in slide-in-from-top-4 duration-500 shadow-xl shadow-accent/5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-black uppercase tracking-[0.2em] text-accent flex items-center gap-2">
                        <MessageSquare className="w-3.5 h-3.5" /> Notas de
                        Encerramento
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 rounded-full"
                        onClick={() => setShowNotesField(false)}
                      >
                        <XCircle className="w-4 h-4 text-accent/40" />
                      </Button>
                    </div>
                    <Textarea
                      placeholder="Descreva as conclusões, evidências ou observações finais..."
                      className="text-sm min-h-[120px] bg-background/50 border-accent/20 focus-visible:ring-accent/30 rounded-xl resize-none"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                    <div className="flex justify-end gap-3 pt-2">
                      <Button
                        variant="ghost"
                        className="text-[10px] font-black uppercase tracking-widest h-9"
                        onClick={() => setShowNotesField(false)}
                      >
                        Descartar
                      </Button>
                      <Button
                        className="bg-accent text-accent-foreground hover:bg-accent/90 text-[10px] font-black uppercase tracking-widest h-9 px-6 shadow-lg shadow-accent/20"
                        onClick={() =>
                          handleStatusChange(pendingStatus!, notes)
                        }
                      >
                        Confirmar e Encerar
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* History Timeline */}
              <div className="space-y-6 pt-8 border-t border-white/5">
                <SectionHeader icon={History} title="Linha do Tempo" />
                <div className="space-y-6 pl-2">
                  {demand.history?.map((entry: any, idx: number) => (
                    <div key={entry.id} className="flex gap-4 relative">
                      {idx < demand.history.length - 1 && (
                        <div className="absolute left-[7px] top-[24px] bottom-[-24px] w-[2px] bg-white/[0.05]" />
                      )}
                      <div className="w-4 h-4 rounded-full bg-accent/10 border-2 border-accent/30 flex-shrink-0 mt-1 z-10 shadow-sm" />
                      <div className="space-y-1.5 pb-2">
                        <p className="text-sm font-bold tracking-tight text-foreground/90">
                          {entry.description}
                        </p>
                        <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                          <span className="text-accent/80">
                            {entry.user.name}
                          </span>
                          <span className="opacity-30">•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />{" "}
                            {format(
                              new Date(entry.createdAt),
                              "dd/MM/yy HH:mm"
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>

      {demand && (
        <AcceptDemandModal
          demand={demand}
          isOpen={isAcceptModalOpen}
          onClose={() => setIsAcceptModalOpen(false)}
          onSuccess={() => {
            fetchDemandDetails();
            onUpdate();
          }}
        />
      )}
    </Dialog>
  );
}

const StatusActionButton = memo(
  ({
    label,
    color,
    active,
    disabled,
    onClick,
  }: {
    label: string;
    color: "yellow" | "orange" | "green" | "red";
    active: boolean;
    disabled?: boolean;
    onClick: () => void;
  }) => {
    const colors = {
      yellow: "border-yellow-500/20 hover:bg-yellow-500/10 text-yellow-500",
      orange: "border-orange-500/20 hover:bg-orange-500/10 text-orange-500",
      green: "border-green-500/20 hover:bg-green-500/10 text-green-500",
      red: "border-red-500/20 hover:bg-red-500/10 text-red-500",
    };

    return (
      <Button
        variant="outline"
        size="sm"
        className={cn(
          "gap-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all h-10 border-2",
          colors[color],
          (active || disabled) &&
            "bg-white/5 opacity-50 cursor-not-allowed grayscale"
        )}
        onClick={onClick}
        disabled={active || disabled}
      >
        {label}
      </Button>
    );
  }
);
StatusActionButton.displayName = "StatusActionButton";
