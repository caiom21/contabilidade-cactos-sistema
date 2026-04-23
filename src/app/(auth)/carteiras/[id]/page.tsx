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
  ArrowLeft
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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

interface PortfolioDetail {
  id: string;
  name: string;
  description: string | null;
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

export default function PortfolioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  // v6.0 — Validação de UUID no Client Side para evitar chamadas de API inválidas
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  
  useEffect(() => {
    if (!isUuid) {
      toast.error("Identificador de carteira inválido");
      router.push("/carteiras");
    }
  }, [isUuid, router]);

  const { data: session, status } = useSession();
  const [portfolio, setPortfolio] = useState<PortfolioDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [availableClients, setAvailableClients] = useState<any[]>([]);
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedMember, setSelectedMember] = useState({ userId: "", level: "VIEW" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function fetchPortfolio() {
    try {
      const res = await fetch(`/api/portfolios/${id}`);
      const data = await res.json();
      if (res.ok) {
        setPortfolio(data);
      } else {
        toast.error(data.error || "Erro ao carregar detalhes");
        router.push("/carteiras");
      }
    } catch (error) {
      toast.error("Erro de conexão");
    } finally {
      setLoading(false);
    }
  }

  async function fetchAvailableEntities() {
    try {
      const [clientsRes, usersRes] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/users")
      ]);
      const clients = await clientsRes.json();
      const users = await usersRes.json();
      
      // Filtrar clientes que já estão no portfólio
      const linkedClientIds = new Set(portfolio?.clients.map(c => c.client.id) || []);
      setAvailableClients(clients.filter((c: any) => !linkedClientIds.has(c.id)));
      
      // Filtrar usuários que já são membros
      const linkedUserIds = new Set(portfolio?.members.map(m => m.user.id) || []);
      setAvailableUsers(users.filter((u: any) => !linkedUserIds.has(u.id)));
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
        body: JSON.stringify({ clientId: selectedClientId })
      });
      if (!res.ok) throw new Error();
      toast.success("Cliente vinculado com sucesso");
      setIsClientModalOpen(false);
      fetchPortfolio();
    } catch (error) {
      toast.error("Erro ao vincular cliente");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAddMember() {
    if (!selectedMember.userId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/portfolios/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          userId: selectedMember.userId, 
          permissionLevel: selectedMember.level 
        })
      });
      if (!res.ok) throw new Error();
      toast.success("Membro adicionado com sucesso");
      setIsMemberModalOpen(false);
      fetchPortfolio();
    } catch (error) {
      toast.error("Erro ao adicionar membro");
    } finally {
      setIsSubmitting(false);
    }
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
          {session?.user?.role === "ADMIN" && (
            <Button className="bg-accent text-[#1A1A1A] hover:bg-accent-dim">
              Configurações
            </Button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Lado Esquerdo: Estatísticas e Info */}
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

        {/* Lado Direito: Tabelas de Gestão */}
        <div className="lg:col-span-2 space-y-8">
          {/* Seção de Membros */}
          <div className="rounded-2xl border border-border/50 overflow-hidden bg-card/30 backdrop-blur-sm">
            <div className="p-4 border-b border-border/50 flex justify-between items-center bg-accent/5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Users className="w-4 h-4 text-accent" />
                EQUIPE DA CARTEIRA
              </div>
              {session?.user?.role === "ADMIN" && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="text-accent hover:bg-accent/10"
                  onClick={() => {
                    fetchAvailableEntities();
                    setIsMemberModalOpen(true);
                  }}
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
                      <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight">
                        {m.permissionLevel}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {session?.user?.role === "ADMIN" && m.user.id !== portfolio.owner.id && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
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
              {session?.user?.role === "ADMIN" && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="text-accent hover:bg-accent/10"
                  onClick={() => {
                    fetchAvailableEntities();
                    setIsClientModalOpen(true);
                  }}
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
                    <TableCell className="text-sm font-medium">
                      {c.client.nomeRazaoSocial}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {c.client.cnpj}
                    </TableCell>
                    <TableCell className="text-right">
                      {session?.user?.role === "ADMIN" && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10">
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
            <DialogDescription>
              Selecione uma empresa já cadastrada para adicionar a esta carteira.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Selecionar Cliente</Label>
              <Select onValueChange={(val: any) => setSelectedClientId(val)}>
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue placeholder="Selecione uma empresa..." />
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-border/50">
                  {availableClients.map(c => (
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
            <DialogDescription>
              Escolha um membro da equipe e seu nível de permissão nesta carteira.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Membro</Label>
              <Select onValueChange={(val: any) => setSelectedMember({...selectedMember, userId: val})}>
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue placeholder="Selecione um funcionário..." />
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-border/50">
                  {availableUsers.map(u => (
                    <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nível de Acesso</Label>
              <Select onValueChange={(val: any) => setSelectedMember({...selectedMember, level: val})} defaultValue="VIEW">
                <SelectTrigger className="bg-black/20 border-border/50">
                  <SelectValue />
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
    </PageContainer>
  );
}
