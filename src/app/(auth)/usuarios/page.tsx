"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import type { Role } from "@prisma/client";
import { PageContainer } from "@/components/layout/PageContainer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils/formatters";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserForm } from "@/components/users/UserForm";
import { toast } from "sonner";
import { Loader2, UserPlus, Shield, UserX, UserCheck, Key, Eye, EyeOff, RefreshCw, Copy } from "lucide-react";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  ACCOUNTANT: "Contador",
  AUXILIARY: "Auxiliar",
};

export default function UsuariosPage() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});

  async function fetchUsers() {
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (res.ok) setUsers(data);
    } catch (error) {
      toast.error("Erro ao carregar usuários");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (sessionStatus === "unauthenticated") router.push("/login");
    if (session?.user?.role && session.user.role !== "ADMIN") router.push("/dashboard");
    if (sessionStatus === "authenticated") fetchUsers();
  }, [sessionStatus, session]);

  async function handleResetMfa(user: any) {
    if (!confirm(`Deseja realmente resetar o MFA de ${user.name}? O usuário perderá o acesso secundário atual.`)) return;

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetMfa: true })
      });

      if (!res.ok) throw new Error();
      toast.success("MFA resetado com sucesso");
      fetchUsers();
    } catch (error) {
      toast.error("Erro ao resetar MFA");
    }
  }

  async function handleToggleStatus(user: any) {
    const action = user.isActive ? "desativar" : "ativar";
    if (!confirm(`Tem certeza que deseja ${action} este usuário?`)) return;

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: user.isActive ? "DELETE" : "PATCH",
        ...( !user.isActive && { 
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: true }) 
        })
      });

      if (!res.ok) throw new Error();
      toast.success(`Usuário ${user.isActive ? "desativado" : "reativado"} com sucesso`);
      fetchUsers();
    } catch (error) {
      toast.error(`Erro ao ${action} usuário`);
    }
  }

  if (loading) {
    return (
      <PageContainer title="Usuários" description="Carregando...">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Usuários"
      description={`${users.length} usuários cadastrados`}
      actions={
        <Button
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
          onClick={() => {
            setSelectedUser(null);
            setIsModalOpen(true);
          }}
        >
          <UserPlus className="w-4 h-4 mr-2" />
          Novo Usuário
        </Button>
      }
    >
      <div className="rounded-xl border border-border overflow-hidden bg-card/30 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/50">
              <TableHead>Usuário</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>MFA</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Último acesso</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id} className="border-border/50 hover:bg-accent/5 transition-colors">
                <TableCell>
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={u.role === "ADMIN" ? "success" : "outline"} className="gap-1">
                    {u.role === "ADMIN" && <Shield className="w-3 h-3" />}
                    {ROLE_LABELS[u.role] || u.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Badge variant={u.mfaEnabled ? "success" : "warning"} className="variant-glow">
                      {u.mfaEnabled ? "Ativo" : "Inativo"}
                    </Badge>
                    {u.mfaSecret && (
                      <div className="flex items-center gap-1 group">
                        <span className="text-[10px] font-mono text-muted-foreground bg-black/40 px-2 py-0.5 rounded border border-white/5">
                          {revealedSecrets[u.id] ? u.mfaSecret : "••••••••"}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 hover:bg-accent/20 text-accent/70 hover:text-accent"
                          onClick={() => setRevealedSecrets(prev => ({ ...prev, [u.id]: !prev[u.id] }))}
                          title={revealedSecrets[u.id] ? "Ocultar segredo" : "Mostrar segredo"}
                        >
                          {revealedSecrets[u.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </Button>
                        {revealedSecrets[u.id] && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7 hover:bg-accent/20 text-accent/70 hover:text-accent animate-in fade-in zoom-in duration-200"
                            onClick={() => {
                              navigator.clipboard.writeText(u.mfaSecret);
                              toast.success("Segredo copiado!");
                            }}
                            title="Copiar segredo"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={u.isActive ? "success" : "outline"}>
                    {u.isActive ? "Ativo" : "Desativado"}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Nunca"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        setSelectedUser(u);
                        setIsModalOpen(true);
                      }}
                    >
                      Editar
                    </Button>
                    {u.mfaEnabled && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-warning hover:bg-warning/10"
                        onClick={() => handleResetMfa(u)}
                        title="Resetar MFA"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className={u.isActive ? "text-destructive hover:bg-destructive/10" : "text-success hover:bg-success/10"}
                      onClick={() => handleToggleStatus(u)}
                      disabled={u.id === session?.user?.id}
                    >
                      {u.isActive ? (
                        <><UserX className="w-4 h-4 mr-1" /> Desativar</>
                      ) : (
                        <><UserCheck className="w-4 h-4 mr-1" /> Ativar</>
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#1A1A1A] border-border/50">
          <DialogHeader>
            <DialogTitle>{selectedUser ? "Editar Usuário" : "Criar Novo Usuário"}</DialogTitle>
            <DialogDescription>
              Preencha os dados abaixo. {selectedUser ? "As alterações serão auditadas." : "Um e-mail será enviado com os dados de acesso."}
            </DialogDescription>
          </DialogHeader>
          <UserForm 
            user={selectedUser} 
            onSuccess={() => {
              setIsModalOpen(false);
              fetchUsers();
            }} 
          />
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
