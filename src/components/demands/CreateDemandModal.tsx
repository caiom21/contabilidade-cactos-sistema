"use client";

import { useState, useEffect, useCallback, memo } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, RadioTower, Users, Briefcase, Layers, Paperclip, X, Upload, Sparkles, MessageSquare, Calendar } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { uploadDocument, DEMAND_ATTACHMENTS_BUCKET } from "@/lib/storage";
import { cn } from "@/lib/utils";

interface CreateDemandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  sectors: any[];
}

const ResponsibleUserList = memo(({ users, selectedIds, onToggle }: { 
  users: any[], 
  selectedIds: string[], 
  onToggle: (id: string, checked: boolean) => void 
}) => {
  return (
    <div className="grid grid-cols-2 gap-2 max-h-[120px] overflow-y-auto p-3 border border-white/5 rounded-2xl bg-white/[0.02] custom-scrollbar shadow-inner">
      {users.map(u => (
        <div 
          key={u.id} 
          className={cn(
            "flex items-center gap-2.5 p-2 rounded-xl border transition-all duration-300",
            selectedIds.includes(u.id) 
              ? "bg-accent/10 border-accent/30 shadow-sm" 
              : "bg-transparent border-transparent hover:bg-white/5"
          )}
        >
          <input 
            type="checkbox"
            id={`user-${u.id}`}
            checked={selectedIds.includes(u.id)}
            onChange={(e) => onToggle(u.id, e.target.checked)}
            className="w-4 h-4 rounded-md border-white/10 text-accent focus:ring-accent/30 bg-white/5 cursor-pointer"
          />
          <label htmlFor={`user-${u.id}`} className="text-[11px] font-bold truncate cursor-pointer tracking-tight">{u.name}</label>
        </div>
      ))}
    </div>
  );
});

ResponsibleUserList.displayName = "ResponsibleUserList";

const FormLabel = memo(({ children, required, icon: Icon }: { children: React.ReactNode, required?: boolean, icon?: any }) => (
  <Label className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70 flex items-center gap-2 mb-2">
    {Icon && <Icon className="w-3 h-3 text-accent/70" />}
    {children} {required && <span className="text-accent">*</span>}
  </Label>
));
FormLabel.displayName = "FormLabel";

export function CreateDemandModal({ isOpen, onClose, onSuccess, sectors }: CreateDemandModalProps) {
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    description: "",
    deadline: "",
    clientId: "",
    sectorId: "",
    responsibleIds: [] as string[],
    observations: "",
    broadcastType: "" as "" | "SECTOR" | "PORTFOLIO",
    targetId: ""
  });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [portfolios, setPortfolios] = useState<any[]>([]);

  const fetchClients = useCallback(async () => {
    try {
      const res = await fetch("/api/clients");
      const data = await res.json();
      setClients(data);
    } catch (e) {
      console.error("Error fetching clients", e);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users"); 
      const data = await res.json();
      setUsers(data.filter((u: any) => u.role !== 'REQUESTER'));
    } catch (e) {
      console.error("Error fetching users", e);
    }
  }, []);

  const fetchPortfolios = useCallback(async (clientId: string) => {
    if (!clientId) {
      setPortfolios([]);
      return;
    }
    try {
      const res = await fetch(`/api/clients/${clientId}/portfolios`);
      if (res.ok) setPortfolios(await res.json());
    } catch (e) {
      console.error("Error fetching portfolios", e);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchClients();
      fetchUsers();
    }
  }, [isOpen, fetchClients, fetchUsers]);

  useEffect(() => {
    if (formData.clientId) {
      fetchPortfolios(formData.clientId);
    } else {
      setPortfolios([]);
    }
  }, [formData.clientId, fetchPortfolios]);

  const handleToggleUser = useCallback((userId: string, checked: boolean) => {
    setFormData(prev => {
      const nextIds = checked 
        ? [...prev.responsibleIds, userId]
        : prev.responsibleIds.filter(id => id !== userId);
      return { ...prev, responsibleIds: nextIds };
    });
  }, []);

  const handleFieldChange = useCallback((field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.clientId || !formData.sectorId || !formData.deadline) {
      toast.error("Preencha os campos obrigatórios");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/demands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        const demand = await res.json();
        
        if (selectedFiles.length > 0) {
          for (const file of selectedFiles) {
            try {
              const storagePath = `demands/${demand.id}/${Date.now()}-${file.name}`;
              await uploadDocument(storagePath, file, DEMAND_ATTACHMENTS_BUCKET);
              
              await fetch(`/api/demands/${demand.id}/attachments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  fileName: file.name,
                  fileSize: file.size,
                  mimeType: file.type,
                  storagePath
                }),
              });
            } catch (err) {
              console.error(`Failed to upload ${file.name}`, err);
              toast.error(`Erro ao enviar arquivo: ${file.name}`);
            }
          }
        }

        toast.success("Demanda criada com sucesso!");
        onSuccess();
        onClose();
      } else {
        throw new Error();
      }
    } catch (error) {
      toast.error("Erro ao criar demanda");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] bg-card/80 backdrop-blur-2xl border-white/10 p-0 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <DialogHeader className="px-8 pt-8 pb-4 bg-gradient-to-b from-white/[0.05] to-transparent">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-accent/10 border border-accent/20">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
            <DialogTitle className="text-2xl font-black tracking-tight leading-none">
              Nova <span className="text-accent">Demanda</span>
            </DialogTitle>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col max-h-[85vh]">
          <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8 custom-scrollbar">
            {/* Top Grid: Cliente & Setor */}
            {/* Top Grid: Cliente, Setor & Prazo */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1 overflow-hidden">
                <FormLabel required icon={Briefcase}>Cliente</FormLabel>
                <Select value={formData.clientId} onValueChange={(v: any) => handleFieldChange("clientId", v || "")}>
                  <SelectTrigger className="bg-background border border-input h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all w-full shadow-sm">
                    <SelectValue placeholder="Selecione o cliente">
                      {(option) => {
                        if (!option) return "Selecione o cliente";
                        const client = clients?.find(c => c.id === option.value);
                        return client ? client.nomeRazaoSocial : option.value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl max-w-[90vw] md:max-w-[400px]">
                    {clients.map(c => (
                      <SelectItem key={c.id} value={c.id} className="text-xs font-medium focus:bg-accent focus:text-accent-foreground py-2.5 cursor-pointer">
                        {c.nomeRazaoSocial}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 overflow-hidden">
                <FormLabel required icon={Layers}>Setor Operacional</FormLabel>
                <Select value={formData.sectorId} onValueChange={(v: any) => handleFieldChange("sectorId", v || "")}>
                  <SelectTrigger className="bg-background border border-input h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all w-full shadow-sm">
                    <SelectValue placeholder="Selecione o setor">
                      {(option) => {
                        if (!option) return "Selecione o setor";
                        const sector = sectors?.find(s => s.id === option.value);
                        return sector ? sector.name : option.value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl max-w-[90vw] md:max-w-[300px]">
                    {sectors.map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-xs font-medium focus:bg-accent focus:text-accent-foreground py-2.5 cursor-pointer">
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <FormLabel required icon={Calendar}>Prazo Final</FormLabel>
                <Input
                  id="deadline"
                  type="date"
                  className="bg-white/[0.03] border-white/10 h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all"
                  value={formData.deadline}
                  onChange={(e) => handleFieldChange("deadline", e.target.value)}
                />
              </div>
            </div>

            {/* Assignment Section (Moved Up for Prominence) */}
            <div className="space-y-4 p-6 rounded-[2rem] bg-accent/5 border border-accent/20 shadow-[0_0_15px_rgba(var(--accent),0.1)] mt-2 mb-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-bl-full blur-3xl" />
              <Label className="flex items-center gap-2.5 text-accent font-black text-[12px] uppercase tracking-[0.2em] mb-4">
                <Users className="w-4 h-4" />
                Atribuição de Responsáveis
              </Label>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                {/* Specific Users */}
                <div className="space-y-3">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-2">
                    Usuários Específicos
                  </Label>
                  <ResponsibleUserList 
                    users={users} 
                    selectedIds={formData.responsibleIds} 
                    onToggle={handleToggleUser} 
                  />
                </div>

                {/* Broadcast */}
                <div className="space-y-3 border-t md:border-t-0 md:border-l border-white/5 pt-6 md:pt-0 md:pl-8">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-2">
                    <RadioTower className="w-3.5 h-3.5 text-accent" />
                    Distribuição em Massa (Opcional)
                  </Label>
                  
                  <div className="space-y-4 mt-2">
                    <div className="space-y-2">
                       <Select 
                          value={formData.broadcastType === "PORTFOLIO" ? formData.targetId : "none"}
                          onValueChange={(v) => {
                             if (v === "none") {
                                setFormData(prev => ({...prev, broadcastType: "", targetId: ""}))
                             } else {
                                setFormData(prev => ({...prev, broadcastType: "PORTFOLIO", targetId: v || ""}))
                             }
                          }}
                          disabled={!formData.clientId || portfolios.length === 0}
                       >
                          <SelectTrigger className="bg-background border border-accent/20 text-xs font-bold h-10 rounded-xl transition-all hover:bg-accent/5 w-full shadow-sm">
                             <SelectValue placeholder={!formData.clientId ? "Selecione um cliente primeiro" : portfolios.length === 0 ? "Sem carteiras disponíveis" : "Atribuir à Carteira..."}>
                               {(option) => {
                                 if (!option || option.value === "none") return !formData.clientId ? "Selecione um cliente primeiro" : portfolios.length === 0 ? "Sem carteiras disponíveis" : "Atribuir à Carteira...";
                                 const portfolio = portfolios?.find((p) => p.id === option.value);
                                 return portfolio ? portfolio.name : option.value;
                               }}
                             </SelectValue>
                          </SelectTrigger>
                         <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl">
                            <SelectItem value="none" className="text-xs font-medium py-2 text-muted-foreground cursor-pointer">Não atribuir por carteira</SelectItem>
                             {portfolios.map(p => (
                               <SelectItem key={p.id} value={p.id} className="text-xs font-medium py-2 cursor-pointer focus:bg-accent focus:text-accent-foreground">
                                 {p.name}
                               </SelectItem>
                             ))}
                         </SelectContent>
                       </Select>
                    </div>

                    <div className="space-y-2">
                       <Select 
                          value={formData.broadcastType === "SECTOR" ? formData.targetId : "none"}
                          onValueChange={(v) => {
                             if (v === "none") {
                                setFormData(prev => ({...prev, broadcastType: "", targetId: ""}))
                             } else {
                                setFormData(prev => ({...prev, broadcastType: "SECTOR", targetId: v || ""}))
                             }
                          }}
                       >
                          <SelectTrigger className="bg-background border border-accent/20 text-xs font-bold h-10 rounded-xl transition-all hover:bg-accent/5 w-full shadow-sm">
                             <SelectValue placeholder="Atribuir a um Setor Inteiro...">
                               {(option) => {
                                 if (!option || option.value === "none") return "Atribuir a um Setor Inteiro...";
                                 const sector = sectors?.find((s) => s.id === option.value);
                                 return sector ? sector.name : option.value;
                               }}
                             </SelectValue>
                          </SelectTrigger>
                         <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl">
                            <SelectItem value="none" className="text-xs font-medium py-2 text-muted-foreground cursor-pointer">Não atribuir por setor</SelectItem>
                             {sectors.map(s => (
                               <SelectItem key={s.id} value={s.id} className="text-xs font-medium py-2 cursor-pointer focus:bg-accent focus:text-accent-foreground">
                                 {s.name}
                               </SelectItem>
                             ))}
                         </SelectContent>
                       </Select>
                    </div>
                    
                    {(formData.broadcastType === "PORTFOLIO" || formData.broadcastType === "SECTOR") && (
                      <p className="text-[10px] text-accent/80 font-bold leading-relaxed bg-accent/10 p-3 rounded-xl border border-accent/20 animate-in fade-in zoom-in-95 mt-2 shadow-inner">
                        A demanda será enviada automaticamente para todos os membros {formData.broadcastType === "PORTFOLIO" ? "desta carteira" : "deste setor"} em conjunto com os usuários selecionados ao lado.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Description Area */}
            <div className="space-y-2 pt-2">
              <FormLabel required icon={MessageSquare}>Escopo da Demanda</FormLabel>
              <Textarea
                id="description"
                placeholder="Descreva detalhadamente o objetivo desta demanda..."
                className="bg-background border border-input min-h-[120px] text-sm font-medium resize-none focus-visible:ring-accent/30 rounded-[1.5rem] p-5 shadow-sm"
                value={formData.description}
                onChange={(e) => handleFieldChange("description", e.target.value)}
              />
            </div>

            {/* Attachments Section */}
            <div className="space-y-4 pt-2">
              <FormLabel icon={Paperclip}>Arquivos de Apoio (Opcional)</FormLabel>
              
              <div className="space-y-4">
                <div className="relative group">
                  <div className="border-2 border-dashed border-border/40 rounded-[2.5rem] p-8 flex flex-col items-center justify-center gap-4 hover:border-accent/30 hover:bg-accent/5 transition-all duration-700 cursor-pointer shadow-sm shadow-inner group/area overflow-hidden bg-background">
                    <div className="relative">
                      <div className="p-4 rounded-2xl bg-accent/10 border border-accent/20 group-hover/area:scale-110 group-hover/area:rotate-3 transition-all duration-700 z-10 relative">
                        <Upload className="w-6 h-6 text-accent" />
                      </div>
                      <div className="absolute inset-0 bg-accent/20 blur-2xl rounded-full scale-0 group-hover/area:scale-100 transition-transform duration-700 opacity-50" />
                    </div>
                    <div className="text-center space-y-1 z-10">
                      <p className="text-[14px] font-black tracking-tight text-foreground/90">Arraste ou clique para anexar</p>
                      <p className="text-[10px] text-muted-foreground/50 font-black uppercase tracking-[0.2em]">Formatos aceitos: PDF, DOC, IMG, XML, ZIP</p>
                    </div>
                    {/* Background decorative elements */}
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-accent/5 rounded-full blur-3xl group-hover/area:bg-accent/10 transition-colors" />
                  </div>
                  <input 
                    type="file" 
                    multiple
                    className="absolute inset-0 opacity-0 cursor-pointer" 
                    onChange={(e) => {
                      if (e.target.files) {
                        setSelectedFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                      }
                    }}
                  />
                </div>

                {selectedFiles.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
                    {selectedFiles.map((file, idx) => (
                      <div key={`${file.name}-${idx}`} className="flex items-center justify-between p-3 rounded-2xl bg-background border border-border/40 hover:border-accent/30 transition-all duration-300 animate-in slide-in-from-left-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-accent/20 flex items-center justify-center">
                            <Paperclip className="w-3.5 h-3.5 text-accent" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[11px] font-bold truncate tracking-tight" title={file.name}>{file.name}</span>
                            <span className="text-[9px] text-muted-foreground/70 font-black tracking-widest uppercase mt-0.5">{(file.size / 1024).toFixed(1)} KB</span>
                          </div>
                        </div>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 rounded-xl text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          onClick={() => setSelectedFiles(prev => prev.filter((_, i) => i !== idx))}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="px-8 py-6 bg-white/[0.02] border-t border-white/5 flex items-center justify-end gap-4 shadow-2xl">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={onClose} 
              disabled={loading} 
              className="text-[10px] font-black uppercase tracking-widest h-11 px-6 rounded-xl hover:bg-white/5"
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={loading} 
              className="bg-accent text-accent-foreground hover:bg-accent/90 min-w-[160px] h-11 text-[10px] font-black uppercase tracking-widest rounded-xl shadow-lg shadow-accent/20 active:scale-95 transition-all"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
              {loading ? "Criando..." : "Lançar Demanda"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}


