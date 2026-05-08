"use client";

import { useEffect, useState, useCallback, memo } from "react";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Users, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PortfolioEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  portfolio?: any;
  sectorId: string;
  onSuccess: () => void;
}

const MemberItem = memo(({ user, isSelected, onToggle }: { user: any, isSelected: boolean, onToggle: (id: string) => void }) => (
  <div 
    onClick={() => onToggle(user.id)}
    className={cn(
      "flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all text-xs",
      isSelected 
        ? "bg-accent/10 text-accent border border-accent/20" 
        : "hover:bg-accent/5 border border-transparent"
    )}
  >
    <span>{user.name}</span>
    {isSelected && <CheckCircle2 className="w-3 h-3" />}
  </div>
));

MemberItem.displayName = "MemberItem";

export function PortfolioEditDialog({ 
  isOpen, 
  onClose, 
  portfolio, 
  sectorId,
  onSuccess 
}: PortfolioEditDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });
  const [sectorUsers, setSectorUsers] = useState<any[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const fetchMembersData = useCallback(async () => {
    if (!isOpen) return;
    setLoadingMembers(true);
    try {
      const [usersRes, membersRes] = await Promise.all([
        fetch(`/api/admin/sectors/${sectorId}/members`),
        portfolio ? fetch(`/api/portfolios/${portfolio.id}/members`) : Promise.resolve(null)
      ]);

      if (usersRes.ok) {
        const users = await usersRes.json();
        setSectorUsers(users.map((m: any) => m.user));
      }

      if (membersRes && membersRes.ok) {
        const members = await membersRes.json();
        setSelectedMembers(members.map((m: any) => m.user.id));
      } else {
        setSelectedMembers([]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingMembers(false);
    }
  }, [isOpen, sectorId, portfolio]);

  useEffect(() => {
    if (portfolio) {
      setFormData({
        name: portfolio.name,
        description: portfolio.description || "",
      });
    } else {
      setFormData({
        name: "",
        description: "",
      });
    }
    fetchMembersData();
  }, [portfolio, isOpen, sectorId, fetchMembersData]);

  const toggleMember = useCallback((userId: string) => {
    setSelectedMembers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("O nome é obrigatório");

    setLoading(true);
    try {
      const url = portfolio ? `/api/portfolios/${portfolio.id}` : "/api/portfolios";
      const method = portfolio ? "PATCH" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          sectorId: sectorId,
        }),
      });

      if (res.ok) {
        const savedPortfolio = await res.json();
        
        if (selectedMembers.length > 0 || portfolio) {
          const portfolioId = portfolio ? portfolio.id : savedPortfolio.id;
          const membersRes = await fetch(`/api/portfolios/${portfolioId}/members`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userIds: selectedMembers }),
          });
          
          if (!membersRes.ok) {
            toast.warning("Carteira salva, mas houve um erro ao sincronizar membros.");
          }
        }

        toast.success(portfolio ? "Carteira atualizada!" : "Carteira criada!");
        onSuccess();
        onClose();
      } else {
        const data = await res.json();
        throw new Error(data.error || "Erro ao salvar carteira");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px] bg-card border-border/50">
        <DialogHeader>
          <DialogTitle>{portfolio ? "Editar Carteira" : "Nova Carteira"}</DialogTitle>
          <DialogDescription>
            {portfolio 
              ? "Atualize as informações desta carteira de clientes."
              : "Crie uma nova carteira para este setor."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="port-name">Nome da Carteira</Label>
            <Input
              id="port-name"
              placeholder="Ex: Carteira Alpha, Clientes PE..."
              className="bg-muted/50 border-input focus:border-accent"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Textarea
              id="port-desc"
              placeholder="Dê contexto sobre este grupo de clientes..."
              className="bg-muted/50 border-input focus:border-accent min-h-[100px]"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="space-y-3">
            <Label className="flex items-center gap-2">
              <Users className="w-4 h-4 text-accent" />
              Membros da Carteira
            </Label>
            <div className="bg-muted/30 rounded-xl border border-border/40 p-2 space-y-1 max-h-[150px] overflow-y-auto custom-scrollbar">
              {loadingMembers ? (
                <div className="flex justify-center p-4">
                  <Loader2 className="w-4 h-4 animate-spin text-accent" />
                </div>
              ) : sectorUsers.map((user) => (
                <MemberItem 
                  key={user.id} 
                  user={user} 
                  isSelected={selectedMembers.includes(user.id)} 
                  onToggle={toggleMember} 
                />
              ))}
              {sectorUsers.length === 0 && !loadingMembers && (
                <p className="text-[10px] text-muted-foreground text-center py-2">
                  Adicione usuários ao setor primeiro.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="bg-accent text-accent-foreground hover:bg-accent-dim"
              disabled={loading || !formData.name.trim()}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Salvar Alterações"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

