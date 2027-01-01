"use client";

import { useState, useEffect, useCallback, memo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Calendar,
  Clock3,
  Loader2,
  MessageSquare,
  Paperclip,
  RadioTower,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
  Briefcase,
  Layers,
} from "lucide-react";
import { uploadDocument, DEMAND_ATTACHMENTS_BUCKET } from "@/lib/storage";
import { cn } from "@/lib/utils";

interface CreateDemandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  sectors: any[];
}

interface AssignableUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

interface ClientOption {
  id: string;
  nomeRazaoSocial: string;
  nomeFantasia?: string | null;
  cnpj?: string | null;
}

const ResponsibleUserList = memo(
  ({
    users,
    selectedIds,
    onToggle,
    loading,
    error,
    onRetry,
  }: {
    users: AssignableUser[];
    selectedIds: string[];
    onToggle: (id: string, checked: boolean) => void;
    loading: boolean;
    error: string | null;
    onRetry: () => void;
  }) => {
    const [searchTerm, setSearchTerm] = useState("");
    const query = searchTerm.trim().toLocaleLowerCase("pt-BR");
    const filteredUsers = users.filter((user) =>
      `${user.name} ${user.email}`.toLocaleLowerCase("pt-BR").includes(query)
    );

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="demand-assignee-search"
            className="text-xs font-semibold"
          >
            Usuários específicos
          </Label>
          <span
            className="shrink-0 text-xs text-muted-foreground"
            aria-live="polite"
          >
            {selectedIds.length} selecionado
            {selectedIds.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="demand-assignee-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar por nome ou e-mail"
            className="h-10 pl-9"
          />
        </div>

        {loading ? (
          <p
            className="rounded-xl border border-border/50 p-4 text-sm text-muted-foreground"
            role="status"
          >
            Carregando usuários...
          </p>
        ) : error ? (
          <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        ) : users.length === 0 ? (
          <p className="rounded-xl border border-border/50 p-4 text-sm text-muted-foreground">
            Não há usuários ativos disponíveis para atribuição.
          </p>
        ) : filteredUsers.length === 0 ? (
          <p className="rounded-xl border border-border/50 p-4 text-sm text-muted-foreground">
            Nenhum usuário corresponde à busca.
          </p>
        ) : (
          <div
            className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto rounded-2xl border border-border/50 bg-background/50 p-3 custom-scrollbar"
            role="group"
            aria-label="Selecionar usuários responsáveis"
          >
            {filteredUsers.map((user) => {
              const checked = selectedIds.includes(user.id);
              return (
                <label
                  key={user.id}
                  htmlFor={`demand-assignee-${user.id}`}
                  className={cn(
                    "flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors hover:border-accent/40 hover:bg-accent/5",
                    checked
                      ? "border-accent/40 bg-accent/10"
                      : "border-transparent bg-transparent"
                  )}
                >
                  <input
                    type="checkbox"
                    id={`demand-assignee-${user.id}`}
                    checked={checked}
                    onChange={(event) =>
                      onToggle(user.id, event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-accent focus-visible:ring-2 focus-visible:ring-accent"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {user.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

ResponsibleUserList.displayName = "ResponsibleUserList";

const FormLabel = memo(
  ({
    children,
    required,
    icon: Icon,
  }: {
    children: React.ReactNode;
    required?: boolean;
    icon?: any;
  }) => (
    <Label className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/70 flex items-center gap-2 mb-2">
      {Icon && <Icon className="w-3 h-3 text-accent/70" />}
      {children} {required && <span className="text-accent">*</span>}
    </Label>
  )
);
FormLabel.displayName = "FormLabel";

export function CreateDemandModal({
  isOpen,
  onClose,
  onSuccess,
  sectors,
}: CreateDemandModalProps) {
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsError, setClientsError] = useState<string | null>(null);
  const [clientSearch, setClientSearch] = useState("");
  const [clientOptionsOpen, setClientOptionsOpen] = useState(false);
  const [users, setUsers] = useState<AssignableUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    description: "",
    deadline: "",
    deadlineTime: "17:00",
    clientId: "",
    sectorId: "",
    responsibleIds: [] as string[],
    observations: "",
    broadcastType: "" as "" | "SECTOR" | "PORTFOLIO",
    targetId: "",
  });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [portfolios, setPortfolios] = useState<any[]>([]);

  const fetchClients = useCallback(async () => {
    setClientsLoading(true);
    setClientsError(null);
    try {
      const res = await fetch("/api/clients");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível carregar as empresas.");
      }
      if (!Array.isArray(data)) {
        throw new Error(
          "A resposta do servidor não contém uma lista de empresas."
        );
      }
      setClients(data);
    } catch (error) {
      console.error("Erro ao carregar empresas:", error);
      setClientsError(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar as empresas."
      );
    } finally {
      setClientsLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível carregar os usuários.");
      }
      if (!Array.isArray(data)) {
        throw new Error(
          "A resposta do servidor não contém uma lista de usuários."
        );
      }
      setUsers(
        data.filter(
          (user: AssignableUser) => user.isActive && user.role !== "REQUESTER"
        )
      );
    } catch (error) {
      console.error("Erro ao carregar usuários responsáveis:", error);
      setUsersError(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os usuários."
      );
    } finally {
      setUsersLoading(false);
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
      // Load form options when the creation dialog becomes visible.
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
    setFormData((prev) => {
      const nextIds = checked
        ? prev.responsibleIds.includes(userId)
          ? prev.responsibleIds
          : [...prev.responsibleIds, userId]
        : prev.responsibleIds.filter((id) => id !== userId);
      return { ...prev, responsibleIds: nextIds };
    });
  }, []);

  const handleFieldChange = useCallback((field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const filteredClients = clients.filter((client) => {
    const query = clientSearch.trim().toLocaleLowerCase("pt-BR");
    return (
      !query ||
      `${client.nomeRazaoSocial} ${client.nomeFantasia || ""}`
        .toLocaleLowerCase("pt-BR")
        .includes(query)
    );
  });

  const handleClientSearchChange = (value: string) => {
    setClientSearch(value);
    setClientOptionsOpen(true);
    setFormData((prev) => {
      if (!prev.clientId) return prev;
      return {
        ...prev,
        clientId: "",
        ...(prev.broadcastType === "PORTFOLIO"
          ? { broadcastType: "", targetId: "" }
          : {}),
      };
    });
  };

  const handleClientSelect = (client: ClientOption) => {
    setClientSearch(client.nomeRazaoSocial);
    setClientOptionsOpen(false);
    setFormData((prev) => ({
      ...prev,
      clientId: client.id,
      ...(prev.clientId !== client.id && prev.broadcastType === "PORTFOLIO"
        ? { broadcastType: "", targetId: "" }
        : {}),
    }));
  };

  const addSelectedFiles = (files: FileList | File[]) => {
    const acceptedExtensions = /\.(pdf|docx?|jpe?g|png|xml|zip)$/i;
    const filesToAdd = Array.from(files);
    const acceptedFiles = filesToAdd.filter((file) =>
      acceptedExtensions.test(file.name)
    );

    if (acceptedFiles.length !== filesToAdd.length) {
      toast.error(
        "Alguns arquivos não foram adicionados. Formatos aceitos: PDF, DOC, IMG, XML e ZIP."
      );
    }

    if (acceptedFiles.length > 0) {
      setSelectedFiles((previous) => {
        const existingFiles = new Set(
          previous.map(
            (file) => `${file.name}:${file.size}:${file.lastModified}`
          )
        );
        const newFiles = acceptedFiles.filter(
          (file) =>
            !existingFiles.has(`${file.name}:${file.size}:${file.lastModified}`)
        );
        return [...previous, ...newFiles];
      });
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !formData.clientId ||
      !formData.sectorId ||
      !formData.deadline ||
      !formData.deadlineTime ||
      formData.description.trim().length < 5
    ) {
      toast.error("Preencha os campos obrigatórios");
      return;
    }
    if (!formData.responsibleIds.length && !formData.broadcastType) {
      toast.error("Selecione ao menos um usuário ou grupo responsável");
      return;
    }

    const deadline = new Date(
      `${formData.deadline}T${formData.deadlineTime}:00`
    );
    if (Number.isNaN(deadline.getTime())) {
      toast.error("Informe uma data e horário de entrega válidos");
      return;
    }

    setLoading(true);
    try {
      const demandData = {
        description: formData.description.trim(),
        deadline: deadline.toISOString(),
        clientId: formData.clientId,
        sectorId: formData.sectorId,
        responsibleIds: formData.responsibleIds,
        observations: formData.observations,
        ...(formData.broadcastType && formData.targetId
          ? {
              broadcastType: formData.broadcastType,
              targetId: formData.targetId,
            }
          : {}),
      };
      const res = await fetch("/api/demands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demandData),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Erro ao criar demanda");
      }

      const demand = await res.json();

      if (selectedFiles.length > 0) {
        const failedAttachments: string[] = [];
        for (const file of selectedFiles) {
          try {
            const storagePath = `demands/${demand.id}/${crypto.randomUUID()}-${file.name}`;
            await uploadDocument(storagePath, file, DEMAND_ATTACHMENTS_BUCKET);

            const attachmentRes = await fetch(
              `/api/demands/${demand.id}/attachments`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  fileName: file.name,
                  fileSize: file.size,
                  mimeType: file.type,
                  storagePath,
                }),
              }
            );
            if (!attachmentRes.ok) {
              const result = await attachmentRes.json();
              throw new Error(
                result.error || `Não foi possível registrar ${file.name}`
              );
            }
          } catch (err) {
            console.error(`Failed to upload ${file.name}`, err);
            failedAttachments.push(file.name);
          }
        }

        if (failedAttachments.length > 0) {
          const failureMessage =
            failedAttachments.length === 1
              ? "Demanda criada, mas 1 anexo não ficou disponível para os responsáveis."
              : `Demanda criada, mas ${failedAttachments.length} anexos não ficaram disponíveis para os responsáveis.`;
          toast.error(failureMessage, {
            description: failedAttachments.join(", "),
          });
        } else {
          toast.success(
            "Demanda criada com os anexos disponíveis aos responsáveis."
          );
        }
      } else {
        toast.success("Demanda criada com sucesso!");
      }

      onSuccess();
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao criar demanda"
      );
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
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-1 overflow-visible">
                <FormLabel required icon={Briefcase}>
                  Empresa
                </FormLabel>
                <div
                  className="relative"
                  onBlur={(event) => {
                    if (
                      !(event.relatedTarget instanceof Node) ||
                      !event.currentTarget.contains(event.relatedTarget)
                    ) {
                      setClientOptionsOpen(false);
                    }
                  }}
                >
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="demand-company-search"
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={clientOptionsOpen}
                    aria-controls="demand-company-options"
                    autoComplete="off"
                    placeholder="Pesquisar empresa por nome..."
                    value={clientSearch}
                    onFocus={() => setClientOptionsOpen(true)}
                    onChange={(event) =>
                      handleClientSearchChange(event.target.value)
                    }
                    className="h-11 rounded-xl border border-input bg-background pl-9 text-xs font-bold shadow-sm transition-all focus:ring-accent/20"
                  />
                  {clientOptionsOpen && (
                    <div
                      id="demand-company-options"
                      role="listbox"
                      aria-label="Empresas cadastradas"
                      className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-border/50 bg-card shadow-xl"
                    >
                      {clientsLoading ? (
                        <p
                          className="px-3 py-4 text-sm text-muted-foreground"
                          role="status"
                        >
                          Carregando empresas...
                        </p>
                      ) : clientsError ? (
                        <div className="space-y-2 px-3 py-3">
                          <p className="text-sm text-destructive" role="alert">
                            {clientsError}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={fetchClients}
                          >
                            Tentar novamente
                          </Button>
                        </div>
                      ) : clients.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground">
                          Nenhuma empresa cadastrada está disponível.
                        </p>
                      ) : filteredClients.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground">
                          Nenhuma empresa corresponde à pesquisa.
                        </p>
                      ) : (
                        filteredClients.map((client) => (
                          <button
                            key={client.id}
                            type="button"
                            role="option"
                            aria-selected={formData.clientId === client.id}
                            onClick={() => handleClientSelect(client)}
                            className="flex w-full flex-col items-start gap-1 px-3 py-2.5 text-left transition-colors hover:bg-accent/10 focus-visible:bg-accent/10 focus-visible:outline-none"
                          >
                            <span className="w-full truncate text-sm font-medium">
                              {client.nomeRazaoSocial}
                            </span>
                            {(client.nomeFantasia || client.cnpj) && (
                              <span className="w-full truncate text-xs text-muted-foreground">
                                {[client.nomeFantasia, client.cnpj]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1 overflow-hidden">
                <FormLabel required icon={Layers}>
                  Setor Operacional
                </FormLabel>
                <Select
                  value={formData.sectorId}
                  onValueChange={(v: any) =>
                    handleFieldChange("sectorId", v || "")
                  }
                >
                  <SelectTrigger className="bg-background border border-input h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all w-full shadow-sm">
                    <SelectValue placeholder="Selecione o setor">
                      {sectors.find((s) => s.id === formData.sectorId)?.name ||
                        "Selecione o setor"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl max-w-[90vw] md:max-w-[300px]">
                    {sectors.map((s) => (
                      <SelectItem
                        key={s.id}
                        value={s.id}
                        className="text-xs font-medium focus:bg-accent focus:text-accent-foreground py-2.5 cursor-pointer"
                      >
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <FormLabel required icon={Calendar}>
                  Prazo Final
                </FormLabel>
                <Input
                  id="deadline"
                  type="date"
                  required
                  className="bg-white/[0.03] border-white/10 h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all"
                  value={formData.deadline}
                  onChange={(e) =>
                    handleFieldChange("deadline", e.target.value)
                  }
                />
              </div>

              <div className="space-y-1">
                <FormLabel required icon={Clock3}>
                  Hora de entrega
                </FormLabel>
                <Input
                  id="deadlineTime"
                  type="time"
                  required
                  step={60}
                  className="bg-white/[0.03] border-white/10 h-11 text-xs font-bold rounded-xl focus:ring-accent/20 transition-all"
                  value={formData.deadlineTime}
                  onChange={(e) =>
                    handleFieldChange("deadlineTime", e.target.value)
                  }
                />
                <p className="text-xs text-muted-foreground">Horário local</p>
              </div>
            </div>

            {/* Assignment Section (Moved Up for Prominence) */}
            <div className="space-y-4 p-6 rounded-[2rem] bg-accent/5 border border-accent/20 shadow-[0_0_15px_rgba(var(--accent),0.1)] mt-2 mb-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-bl-full blur-3xl" />
              <Label className="flex items-center gap-2.5 text-accent font-black text-[12px] uppercase tracking-[0.2em] mb-4">
                <Users className="w-4 h-4" />
                Atribuição de Responsáveis
              </Label>
              <p className="text-sm text-muted-foreground">
                Selecione pelo menos um usuário ou distribua a demanda para uma
                carteira ou setor.
              </p>

              <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
                {/* Specific Users */}
                <ResponsibleUserList
                  users={users}
                  selectedIds={formData.responsibleIds}
                  onToggle={handleToggleUser}
                  loading={usersLoading}
                  error={usersError}
                  onRetry={fetchUsers}
                />

                {/* Broadcast */}
                <div className="space-y-3 border-t border-white/5 pt-6 lg:border-l lg:border-t-0 lg:pt-0 lg:pl-8">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-2">
                    <RadioTower className="w-3.5 h-3.5 text-accent" />
                    Distribuição em Massa (Opcional)
                  </Label>

                  <div className="space-y-4 mt-2">
                    <div className="space-y-2">
                      <Select
                        value={
                          formData.broadcastType === "PORTFOLIO"
                            ? formData.targetId
                            : "none"
                        }
                        onValueChange={(v) => {
                          if (v === "none") {
                            setFormData((prev) => ({
                              ...prev,
                              broadcastType: "",
                              targetId: "",
                            }));
                          } else {
                            setFormData((prev) => ({
                              ...prev,
                              broadcastType: "PORTFOLIO",
                              targetId: v || "",
                            }));
                          }
                        }}
                        disabled={!formData.clientId || portfolios.length === 0}
                      >
                        <SelectTrigger className="bg-background border border-accent/20 text-xs font-bold h-10 rounded-xl transition-all hover:bg-accent/5 w-full shadow-sm">
                          <SelectValue
                            placeholder={
                              !formData.clientId
                                ? "Selecione um cliente primeiro"
                                : portfolios.length === 0
                                  ? "Sem carteiras disponíveis"
                                  : "Atribuir à Carteira..."
                            }
                          />
                        </SelectTrigger>
                        <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl">
                          <SelectItem
                            value="none"
                            className="text-xs font-medium py-2 text-muted-foreground cursor-pointer"
                          >
                            Não atribuir por carteira
                          </SelectItem>
                          {portfolios.map((p) => (
                            <SelectItem
                              key={p.id}
                              value={p.id}
                              className="text-xs font-medium py-2 cursor-pointer focus:bg-accent focus:text-accent-foreground"
                            >
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Select
                        value={
                          formData.broadcastType === "SECTOR"
                            ? formData.targetId
                            : "none"
                        }
                        onValueChange={(v) => {
                          if (v === "none") {
                            setFormData((prev) => ({
                              ...prev,
                              broadcastType: "",
                              targetId: "",
                            }));
                          } else {
                            setFormData((prev) => ({
                              ...prev,
                              broadcastType: "SECTOR",
                              targetId: v || "",
                            }));
                          }
                        }}
                      >
                        <SelectTrigger className="bg-background border border-accent/20 text-xs font-bold h-10 rounded-xl transition-all hover:bg-accent/5 w-full shadow-sm">
                          <SelectValue placeholder="Atribuir a um Setor Inteiro..." />
                        </SelectTrigger>
                        <SelectContent className="bg-card/95 backdrop-blur-lg border-border/40 rounded-xl">
                          <SelectItem
                            value="none"
                            className="text-xs font-medium py-2 text-muted-foreground cursor-pointer"
                          >
                            Não atribuir por setor
                          </SelectItem>
                          {sectors.map((s) => (
                            <SelectItem
                              key={s.id}
                              value={s.id}
                              className="text-xs font-medium py-2 cursor-pointer focus:bg-accent focus:text-accent-foreground"
                            >
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {(formData.broadcastType === "PORTFOLIO" ||
                      formData.broadcastType === "SECTOR") && (
                      <p className="text-[10px] text-accent/80 font-bold leading-relaxed bg-accent/10 p-3 rounded-xl border border-accent/20 animate-in fade-in zoom-in-95 mt-2 shadow-inner">
                        A demanda será enviada automaticamente para todos os
                        membros{" "}
                        {formData.broadcastType === "PORTFOLIO"
                          ? "desta carteira"
                          : "deste setor"}{" "}
                        em conjunto com os usuários selecionados ao lado.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Description Area */}
            <div className="space-y-2 pt-2">
              <FormLabel required icon={MessageSquare}>
                Escopo da Demanda
              </FormLabel>
              <Textarea
                id="description"
                required
                minLength={5}
                placeholder="Descreva detalhadamente o objetivo desta demanda..."
                className="bg-background border border-input min-h-[120px] text-sm font-medium resize-none focus-visible:ring-accent/30 rounded-[1.5rem] p-5 shadow-sm"
                value={formData.description}
                onChange={(e) =>
                  handleFieldChange("description", e.target.value)
                }
              />
            </div>

            {/* Attachments Section */}
            <div className="space-y-4 pt-2">
              <FormLabel icon={Paperclip}>
                Arquivos de Apoio (Opcional)
              </FormLabel>

              <div className="space-y-4">
                <div
                  className="relative group"
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={(event) => {
                    if (
                      !(event.relatedTarget instanceof Node) ||
                      !event.currentTarget.contains(event.relatedTarget)
                    ) {
                      setIsDraggingFiles(false);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDraggingFiles(false);
                    addSelectedFiles(event.dataTransfer.files);
                  }}
                >
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-[2.5rem] p-8 flex flex-col items-center justify-center gap-4 transition-all duration-300 cursor-pointer shadow-sm shadow-inner group/area overflow-hidden bg-background",
                      isDraggingFiles
                        ? "border-accent bg-accent/10"
                        : "border-border/40 hover:border-accent/30 hover:bg-accent/5"
                    )}
                  >
                    <div className="relative">
                      <div className="p-4 rounded-2xl bg-accent/10 border border-accent/20 group-hover/area:scale-110 group-hover/area:rotate-3 transition-all duration-700 z-10 relative">
                        <Upload className="w-6 h-6 text-accent" />
                      </div>
                      <div className="absolute inset-0 bg-accent/20 blur-2xl rounded-full scale-0 group-hover/area:scale-100 transition-transform duration-700 opacity-50" />
                    </div>
                    <div className="text-center space-y-1 z-10">
                      <p className="text-[14px] font-black tracking-tight text-foreground/90">
                        Arraste ou clique para anexar
                      </p>
                      <p className="text-[10px] text-muted-foreground/50 font-black uppercase tracking-[0.2em]">
                        Formatos aceitos: PDF, DOC, IMG, XML, ZIP
                      </p>
                    </div>
                    {/* Background decorative elements */}
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-accent/5 rounded-full blur-3xl group-hover/area:bg-accent/10 transition-colors" />
                  </div>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xml,.zip"
                    aria-label="Selecionar arquivos de apoio"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => {
                      if (e.target.files) {
                        addSelectedFiles(e.target.files);
                        e.target.value = "";
                      }
                    }}
                  />
                </div>

                {selectedFiles.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between p-3 rounded-2xl bg-background border border-border/40 hover:border-accent/30 transition-all duration-300 animate-in slide-in-from-left-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-accent/20 flex items-center justify-center">
                            <Paperclip className="w-3.5 h-3.5 text-accent" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span
                              className="text-[11px] font-bold truncate tracking-tight"
                              title={file.name}
                            >
                              {file.name}
                            </span>
                            <span className="text-[9px] text-muted-foreground/70 font-black tracking-widest uppercase mt-0.5">
                              {(file.size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-xl text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          onClick={() =>
                            setSelectedFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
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
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Sparkles className="w-4 h-4 mr-2" />
              )}
              {loading ? "Criando..." : "Lançar Demanda"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
