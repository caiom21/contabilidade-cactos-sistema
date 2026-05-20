"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import {
  Users,
  Briefcase,
  Loader2,
  ShieldCheck,
  UserPlus,
  Building2,
  Trash2,
  ArrowLeft,
  Settings,
  Archive,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface PortfolioDetail {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  owner: { id: string; name: string; email: string };
  members: Array<{
    id: string;
    permissionLevel: string;
    user: { id: string; name: string; email: string; role: string };
  }>;
  clients: Array<{
    id: string;
    client: { id: string; nomeRazaoSocial: string; cnpj: string; isActive: boolean };
  }>;
}

/** Modal de confirmação genérico */
function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirmar",
  destructive = true,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px] bg-[#1A1A1A] border-border/50">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button
            onClick={onConfirm}
            disabled={loading}
            className={
              destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-accent text-[#1A1A1A] hover:bg-accent-dim"
            }
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function PortfolioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  // v6.0 — Validação de UUID no Client Side
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  useEffect(() => {
    if (!isUuid) {
      toast.error("Identificador de carteira inválido");
      router.push("/carteiras");
    }
  }, [isUuid, router]);

  const { status } = useSession();
  const { isAdmin } = usePermissions();

  const [portfolio, setPortfolio] = useState<PortfolioDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals — vincular
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [availableClients, setAvailableClients] = useState<any[]>([]);
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedMember, setSelectedMember] = useState({ userId: "", level: "VIEW" });

  // Modal — configurações
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ name: "", description: "" });

  // Modal — confirmação de remoção
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({ open: false, title: "", description: "", onConfirm: () => { } });

  const [isSubmitting, setIsSubmitting] = useState(false);

  async function fetchPortfolio() {
    try {
      const res = await fetch(`/api/portfolios/${id}`);
      const data = await res.json();
      if (res.ok) {
        setPortfolio(data);
        setSettingsForm({ name: data.name, description: data.description ?? "" });
      } else {
        toast.error(data.error || "Erro ao carregar detalhes");
        router.push("/carteiras");
      }
    } catch {
      toast.error("Erro de conexão");
    } finally {
      setLoading(false);
    }
  }

  async function fetchAvailableEntities() {
    try {
      const [clientsRes, usersRes] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/users"),
      ]);
      const clients = await clientsRes.json();
      const users = await usersRes.json();
      const linkedClientIds = new Set(portfolio?.clients.map((c) => c.client.id) || []);
      setAvailableClients(Array.isArray(clients) ? clients.filter((c: any) => !linkedClientIds.has(c.id)) : []);
      const linkedUserIds = new Set(portfolio?.members.map((m) => m.user.id) || []);
      setAvailableUsers(Array.isArray(users) ? users.filter((u: any) => !linkedUserIds.has(u.id)) : []);
    } catch (error) {
      console.error("Erro ao carregar entidades para vínculo", error);
    }
  }

  async function handleAssignClient() {
    if (!selectedClientId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}/clients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: selectedClientId }),
      });
      if (!res.ok) {
        const data = await res.json();
        const detailMsg = data.details ? JSON.stringify(data.details) : "";
        throw new Error(data.error + (detailMsg ? ": " + detailMsg : "") || "Erro ao vincular cliente");
      }
      toast.success("Cliente vinculado com sucesso");
      setIsClientModalOpen(false);
      setSelectedClientId("");
      fetchPortfolio();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAddMember() {
    if (!selectedMember.userId) {
      toast.error("Selecione um usuário primeiro");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedMember.userId, permissionLevel: selectedMember.level }),
      });
      if (!res.ok) {
        const data = await res.json();
        const detailMsg = data.details ? JSON.stringify(data.details) : "";
        throw new Error(data.error + (detailMsg ? ": " + detailMsg : "") || "Erro ao adicionar membro");
      }
      toast.success("Membro adicionado com sucesso");
      setIsMemberModalOpen(false);
      setSelectedMember({ userId: "", level: "VIEW" });
      fetchPortfolio();
    } catch (error: any) {
      console.error("[ADD_MEMBER_ERROR]", error);
      toast.error(`${error.message} (ID Enviado: ${selectedMember.userId})`);
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Handler real de remoção de membro — chamado após confirmação */
  async function doRemoveMember(memberId: string) {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}/members/${memberId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao remover membro");
      }
      toast.success("Membro removido da carteira");
      fetchPortfolio();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
      setConfirmDialog((prev) => ({ ...prev, open: false }));
    }
  }

  /** Handler real de desvinculação de cliente — chamado após confirmação */
  async function doUnassignClient(clientId: string) {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}/clients?clientId=${clientId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao desvincular cliente");
      }
      toast.success("Cliente removido da carteira");
      fetchPortfolio();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
      setConfirmDialog((prev) => ({ ...prev, open: false }));
    }
  }

  /** Abre confirm dialog para remover membro */
  function confirmRemoveMember(memberId: string, memberName: string) {
    setConfirmDialog({
      open: true,
      title: "Remover Membro",
      description: `Tem certeza que deseja remover "${memberName}" desta carteira? O acesso será revogado imediatamente.`,
      onConfirm: () => doRemoveMember(memberId),
    });
  }

  /** Abre confirm dialog para desvincular cliente */
  function confirmUnassignClient(clientId: string, clientName: string) {
    setConfirmDialog({
      open: true,
      title: "Desvincular Empresa",
      description: `Tem certeza que deseja remover "${clientName}" desta carteira? Os documentos não serão excluídos.`,
      onConfirm: () => doUnassignClient(clientId),
    });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsForm.name) return toast.error("O nome é obrigatório");
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao salvar configurações");
      }
      toast.success("Carteira atualizada com sucesso");
      setIsSettingsOpen(false);
      fetchPortfolio();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleArchivePortfolio() {
    setConfirmDialog({
      open: true,
      title: "Arquivar Carteira",
      description: `Arquivar "${portfolio?.name}" irá ocultá-la do sistema. Clientes e membros não serão excluídos.`,
      onConfirm: async () => {
        setIsSubmitting(true);
        try {
          const res = await fetch(`/api/portfolios/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: false }),
          });
          if (!res.ok) throw new Error();
          toast.success("Carteira arquivada");
          router.push("/carteiras");
        } catch {
          toast.error("Erro ao arquivar carteira");
          setIsSubmitting(false);
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  }

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated") fetchPortfolio();
  }, [status, id]);

  if (loading) {
    return (
      <PageContainer title="Carregando..." description="Sincronizando dados da carteira">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  if (!portfolio) return null;

  const permLevelColors: Record<string, string> = {
    VIEW: "border-blue-500/30 text-blue-400",
    EDIT: "border-yellow-500/30 text-yellow-400",
    MANAGE: "border-accent/30 text-accent",
  };

  return (
    <PageContainer
      title={portfolio.name}
      description={portfolio.description || "Gerenciamento de membros e clientes da carteira."}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/carteiras")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar
          </Button>
          {isAdmin && (
            <Button
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              onClick={() => setIsSettingsOpen(true)}
            >
              <Settings className="w-4 h-4 mr-2" />
              Configurações
            </Button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Resumo lateral */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 rounded-2xl border border-border/50 glass-card">
            <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider">Resumo</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Total de Clientes</span>
                <Badge variant="outline" className="font-mono">{portfolio.clients.length}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Membros da Equipe</span>
                <Badge variant="outline" className="font-mono">{portfolio.members.length}</Badge>
              </div>
              <div className="pt-4 border-t border-border/50">
                <p className="text-xs text-muted-foreground mb-1">Responsável pela Carteira</p>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-xs font-bold text-accent">
                    {portfolio.owner.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{portfolio.owner.name}</p>
                    <p className="text-[10px] text-muted-foreground">{portfolio.owner.email}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabelas de gestão */}
        <div className="lg:col-span-2 space-y-8">
          {/* Seção de Membros */}
          <div className="rounded-2xl border border-border/50 overflow-hidden bg-card/30 backdrop-blur-sm">
            <div className="p-4 border-b border-border/50 flex justify-between items-center bg-accent/5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Users className="w-4 h-4 text-accent" />
                EQUIPE DA CARTEIRA
              </div>
              {isAdmin && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-accent hover:bg-accent/10"
                  onClick={() => { fetchAvailableEntities(); setIsMemberModalOpen(true); }}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Convidar Membro
                </Button>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border/50">
                  <TableHead>Membro</TableHead>
                  <TableHead>Nível</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {portfolio.members.map((m) => (
                  <TableRow key={m.id} className="border-border/50 hover:bg-white/5 transition-colors">
                    <TableCell>
                      <div>
                        <p className="text-sm font-medium">{m.user.name}</p>
                        <p className="text-xs text-muted-foreground">{m.user.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] uppercase font-bold tracking-tight", permLevelColors[m.permissionLevel])}
                      >
                        {m.permissionLevel}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {isAdmin && m.user.id !== portfolio.owner.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => confirmRemoveMember(m.id, m.user.name)}
                          title={`Remover ${m.user.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {portfolio.members.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground italic text-sm">
                      Nenhum membro nesta carteira.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Seção de Clientes */}
          <div className="rounded-2xl border border-border/50 overflow-hidden bg-card/30 backdrop-blur-sm">
            <div className="p-4 border-b border-border/50 flex justify-between items-center bg-accent/5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Building2 className="w-4 h-4 text-accent" />
                CLIENTES VINCULADOS
              </div>
              {isAdmin && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-accent hover:bg-accent/10"
                  onClick={() => { fetchAvailableEntities(); setIsClientModalOpen(true); }}
                >
                  <ShieldCheck className="w-4 h-4 mr-2" />
                  Vincular Empresa
                </Button>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border/50">
                  <TableHead>Empresa</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {portfolio.clients.map((c) => (
                  <TableRow key={c.id} className="border-border/50 hover:bg-white/5 transition-colors">
                    <TableCell className="text-sm font-medium">{c.client.nomeRazaoSocial}</TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">{c.client.cnpj}</TableCell>
                    <TableCell className="text-right">
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => confirmUnassignClient(c.client.id, c.client.nomeRazaoSocial)}
                          title={`Desvincular ${c.client.nomeRazaoSocial}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {portfolio.clients.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground italic text-sm">
                      Nenhum cliente vinculado a esta carteira ainda.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Modal Vincular Cliente */}
      <Dialog open={isClientModalOpen} onOpenChange={setIsClientModalOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#1A1A1A] border-border/50">
          <DialogHeader>
            <DialogTitle>Vincular Empresa</DialogTitle>
            <DialogDescription>Selecione uma empresa já cadastrada para adicionar a esta carteira.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Selecionar Cliente</Label>
              <Select onValueChange={(val: string | null) => { if (val) setSelectedClientId(val); }}>
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue placeholder="Selecione uma empresa...">
                    {(option) => {
                      if (!option) return "Selecione uma empresa...";
                      const client = availableClients.find((c) => c.id === option.value);
                      return client ? client.nomeRazaoSocial : option.value;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-border/50">
                  {availableClients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nomeRazaoSocial}</SelectItem>
                  ))}
                  {availableClients.length === 0 && (
                    <p className="p-2 text-xs text-muted-foreground italic text-center">Nenhum cliente disponível</p>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsClientModalOpen(false)}>Cancelar</Button>
            <Button
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              onClick={handleAssignClient}
              disabled={isSubmitting || !selectedClientId}
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Vincular"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Adicionar Membro */}
      <Dialog open={isMemberModalOpen} onOpenChange={setIsMemberModalOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#1A1A1A] border-border/50">
          <DialogHeader>
            <DialogTitle>Adicionar à Equipe</DialogTitle>
            <DialogDescription>Escolha um membro da equipe e seu nível de permissão.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Membro</Label>
              <Select
                value={selectedMember.userId}
                onValueChange={(val) => { if (val) setSelectedMember({ ...selectedMember, userId: val }); }}
              >
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue placeholder="Selecione um funcionário...">
                    {(option) => {
                      if (!option) return "Selecione um funcionário...";
                      const user = availableUsers.find((u) => u.id === option.value);
                      return user ? `${user.name} (${user.role})` : option.value;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-border/50">
                  {availableUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nível de Acesso</Label>
              <Select
                onValueChange={(val: string | null) => { if (val) setSelectedMember({ ...selectedMember, level: val }); }}
                defaultValue="VIEW"
              >
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue>
                    {(option) => {
                      if (!option) return "Selecione...";
                      const levelLabels: Record<string, string> = {
                        VIEW: "Visualização (Apenas leitura)",
                        EDIT: "Edição (Pode alterar dados)",
                        MANAGE: "Gestão (Pode gerenciar carteira)"
                      };
                      return levelLabels[option.value] ?? option.value;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-border/50">
                  <SelectItem value="VIEW">Visualização (Apenas leitura)</SelectItem>
                  <SelectItem value="EDIT">Edição (Pode alterar dados)</SelectItem>
                  <SelectItem value="MANAGE">Gestão (Pode gerenciar carteira)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsMemberModalOpen(false)}>Cancelar</Button>
            <Button
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              onClick={handleAddMember}
              disabled={isSubmitting || !selectedMember.userId}
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Adicionar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Configurações */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="sm:max-w-[450px] bg-[#1A1A1A] border-border/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-accent" /> Configurações da Carteira
            </DialogTitle>
            <DialogDescription>Edite as informações da carteira ou arquive-a.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSettings} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="settings-name">Nome da Carteira</Label>
              <Input
                id="settings-name"
                className="bg-black/20 border-border/50 focus:border-accent"
                value={settingsForm.name}
                onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-desc">Descrição</Label>
              <Textarea
                id="settings-desc"
                className="bg-black/20 border-border/50 focus:border-accent min-h-[80px]"
                value={settingsForm.description}
                onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })}
              />
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
                onClick={handleArchivePortfolio}
                disabled={isSubmitting}
              >
                <Archive className="w-4 h-4 mr-2" />
                Arquivar Carteira
              </Button>
              <Button type="button" variant="ghost" onClick={() => setIsSettingsOpen(false)} disabled={isSubmitting}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
                disabled={isSubmitting}
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Salvar Alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog global */}
      <ConfirmDialog
        open={confirmDialog.open}
        onOpenChange={(v) => setConfirmDialog((prev) => ({ ...prev, open: v }))}
        title={confirmDialog.title}
        description={confirmDialog.description}
        loading={isSubmitting}
        onConfirm={confirmDialog.onConfirm}
      />
    </PageContainer>
  );
}
