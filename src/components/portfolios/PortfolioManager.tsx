"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Users, Briefcase, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Portfolio {
  id: string;
  name: string;
  description: string | null;
  owner: { id: string; name: string };
  _count: { clients: number; members: number };
  clients: { client: { id: string; nomeRazaoSocial: string; cnpj: string } }[];
  members: { id: string; user: { id: string; name: string; role: string }; permissionLevel: string }[];
}

export function PortfolioManager() {
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const queryClient = useQueryClient();

  const { data: portfolios, isLoading } = useQuery<Portfolio[]>({
    queryKey: ["portfolios"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios");
      if (!res.ok) throw new Error("Falha ao carregar carteiras");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/portfolios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      if (!res.ok) throw new Error("Erro ao criar carteira");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Carteira criada!");
      queryClient.invalidateQueries({ queryKey: ["portfolios"] });
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const permLevelColors = {
    VIEW: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    EDIT: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    MANAGE: "bg-accent/10 text-accent border-accent/20",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Gestão de Carteiras</h2>
          <p className="text-sm text-muted-foreground">Organize clientes em carteiras e controle o acesso da equipe.</p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
        >
          <Plus className="w-4 h-4 mr-2" /> Nova Carteira
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.isArray(portfolios) && portfolios.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-border glass p-5 space-y-4 interactive hover:neon-border transition-all duration-300"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-base">{p.name}</h3>
                  {p.description && (
                    <p className="text-xs text-muted-foreground mt-1">{p.description}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    Dono: <span className="font-medium text-foreground/80">{p.owner.name}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Briefcase className="w-4 h-4" aria-hidden="true" />
                    {p._count.clients}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" aria-hidden="true" />
                    {p._count.members}
                  </span>
                </div>
              </div>

              {p.clients.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Clientes:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.clients.slice(0, 5).map((a) => (
                      <Badge key={a.client.id} variant="secondary" className="text-xs">
                        {a.client.nomeRazaoSocial}
                      </Badge>
                    ))}
                    {p.clients.length > 5 && (
                      <Badge variant="outline" className="text-xs">+{p.clients.length - 5}</Badge>
                    )}
                  </div>
                </div>
              )}

              {p.members.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Membros:</p>
                  <div className="space-y-1">
                    {p.members.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-sm">
                        <span className="text-foreground/80">{m.user.name}</span>
                        <Badge
                          variant="outline"
                          className={cn("text-xs", permLevelColors[m.permissionLevel as keyof typeof permLevelColors])}
                        >
                          {m.permissionLevel}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Dialog de criação */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Carteira</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="portfolio-name">Nome *</Label>
              <Input
                id="portfolio-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Carteira Simples Nacional"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="portfolio-desc">Descrição</Label>
              <Input
                id="portfolio-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Descrição opcional"
                className="mt-1.5"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!newName || createMutation.isPending}
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              >
                {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
