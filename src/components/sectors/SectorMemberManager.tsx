"use client";

import { useEffect, useState, useMemo, useCallback, memo } from "react";
import {
  Users,
  UserPlus,
  UserMinus,
  Loader2,
  Search,
  Mail,
  Shield,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface Member {
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

interface AvailableUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface SectorMemberManagerProps {
  sectorId: string;
  onUpdate: () => void;
}

const MemberCard = memo(
  ({
    member,
    onRemove,
  }: {
    member: Member;
    onRemove: (id: string) => void;
  }) => (
    <Card className="bg-card/20 backdrop-blur-sm border-border/40 group overflow-hidden">
      <CardContent className="p-4">
        <div className="flex justify-between items-start">
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center font-bold text-accent">
              {member.user.name.charAt(0)}
            </div>
            <div>
              <h4 className="font-medium text-sm">{member.user.name}</h4>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Mail className="w-3 h-3" /> {member.user.email}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remover ${member.user.name} do setor`}
            className="h-8 w-8 text-destructive opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            onClick={() => onRemove(member.userId)}
          >
            <UserMinus className="w-4 h-4" />
          </Button>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <Badge
            variant="outline"
            className="text-[10px] bg-muted/50 border-accent/20 text-accent/80 uppercase"
          >
            {member.user.role}
          </Badge>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Shield className="w-3 h-3" />
            <span>Acesso Padrão</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
);

MemberCard.displayName = "MemberCard";

export function SectorMemberManager({
  sectorId,
  onUpdate,
}: SectorMemberManagerProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchData = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const [membersRes, availableRes] = await Promise.all([
          fetch(`/api/admin/sectors/${sectorId}/members`),
          fetch(`/api/admin/sectors/${sectorId}/members?mode=available`),
        ]);

        if (!membersRes.ok || !availableRes.ok) {
          throw new Error("Falha na comunicação com o servidor");
        }

        setMembers(await membersRes.json());
        setAvailableUsers(await availableRes.json());
      } catch (error) {
        console.error("Erro ao carregar dados dos membros:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Erro ao carregar dados dos membros."
        );
      } finally {
        setLoading(false);
      }
    },
    [sectorId]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddMembers = useCallback(async () => {
    if (selectedUsers.length === 0) return;

    try {
      const res = await fetch(`/api/admin/sectors/${sectorId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: selectedUsers }),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Erro ao adicionar membros.");
      }
      toast.success("Membros adicionados!");
      setIsAddModalOpen(false);
      setSelectedUsers([]);
      await fetchData(true);
      onUpdate();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao adicionar membros."
      );
    }
  }, [sectorId, selectedUsers, fetchData, onUpdate]);

  const handleRemoveMember = useCallback(
    async (userId: string) => {
      try {
        const res = await fetch(
          `/api/admin/sectors/${sectorId}/members?userId=${userId}`,
          {
            method: "DELETE",
          }
        );

        if (!res.ok) {
          const result = await res.json();
          throw new Error(result.error || "Erro ao remover membro.");
        }
        toast.success("Membro removido");
        await fetchData(true);
        onUpdate();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Erro ao remover membro."
        );
      }
    },
    [sectorId, fetchData, onUpdate]
  );

  const toggleUserSelection = useCallback((userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  }, []);

  const filteredAvailable = useMemo(
    () =>
      availableUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.email.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [availableUsers, searchTerm]
  );

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Users className="w-5 h-5 text-accent" />
          Membros do Setor
        </h3>
        <Button
          onClick={() => setIsAddModalOpen(true)}
          className="bg-accent/10 text-accent hover:bg-accent hover:text-accent-foreground gap-2 border border-accent/20"
        >
          <UserPlus className="w-4 h-4" /> Adicionar Membro
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {members.map((member) => (
          <MemberCard
            key={member.userId}
            member={member}
            onRemove={handleRemoveMember}
          />
        ))}

        {members.length === 0 && (
          <div className="col-span-full py-12 text-center border-2 border-dashed border-border/30 rounded-xl">
            <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground text-sm">
              Este setor ainda não possui membros.
            </p>
          </div>
        )}
      </div>

      {/* Add Members Dialog */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-[500px] bg-card border-border/50">
          <DialogHeader>
            <DialogTitle>Adicionar Membros ao Setor</DialogTitle>
            <DialogDescription>
              Selecione os usuários que deseja incluir neste setor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou e-mail..."
                className="pl-9 bg-muted/50 border-input focus:border-accent"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {filteredAvailable.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  aria-pressed={selectedUsers.includes(user.id)}
                  onClick={() => toggleUserSelection(user.id)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    selectedUsers.includes(user.id)
                      ? "bg-accent/10 border-accent/50 shadow-[0_0_10px_rgba(var(--primary-rgb),0.05)]"
                      : "bg-muted/50 border-border/30 hover:border-accent/30"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        selectedUsers.includes(user.id)
                          ? "bg-accent text-accent-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {user.name.charAt(0)}
                    </span>
                    <span>
                      <span className="block text-sm font-medium">
                        {user.name}
                      </span>
                      <span className="block text-[10px] text-muted-foreground">
                        {user.email}
                      </span>
                    </span>
                  </span>
                  {selectedUsers.includes(user.id) && (
                    <CheckCircle2 className="w-5 h-5 text-accent" />
                  )}
                </button>
              ))}

              {filteredAvailable.length === 0 && (
                <p className="text-center py-8 text-sm text-muted-foreground">
                  Nenhum usuário disponível encontrado.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsAddModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="bg-accent text-accent-foreground hover:bg-accent-dim"
              disabled={selectedUsers.length === 0}
              onClick={handleAddMembers}
            >
              Adicionar{" "}
              {selectedUsers.length > 0 && `(${selectedUsers.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
