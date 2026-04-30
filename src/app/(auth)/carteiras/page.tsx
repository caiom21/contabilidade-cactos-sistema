"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { 
  FolderPlus, 
  Users, 
  Briefcase, 
  ChevronRight, 
  Loader2,
  ShieldCheck,
  MoreVertical,
  Plus,
  Search
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface Portfolio {
  id: string;
  name: string;
  description: string | null;
  owner: { name: string };
  _count: { clients: number; members: number };
  createdAt: string;
}

export default function CarteirasPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "" });

  async function fetchPortfolios() {
    try {
      const res = await fetch("/api/portfolios");
      const data = await res.json();
      if (res.ok) setPortfolios(data);
    } catch (error) {
      toast.error("Erro ao carregar carteiras");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.name) return toast.error("O nome da carteira é obrigatório");

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/portfolios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error("Erro ao criar carteira");

      toast.success("Carteira criada com sucesso!");
      setIsModalOpen(false);
      setFormData({ name: "", description: "" });
      fetchPortfolios();
    } catch (error) {
      toast.error("Falha ao criar carteira");
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated") fetchPortfolios();
  }, [status]);

  if (loading) {
    return (
      <PageContainer title="Carteiras" description="Organizando sua equipe...">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      </PageContainer>
    );
  }

  const filtered = portfolios.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <PageContainer
      title="Gestão de Carteiras"
      description="Agrupe clientes e defina quem da sua equipe terá acesso a eles."
      actions={
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              id="search-carteiras"
              type="text"
              placeholder="Buscar carteira..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 text-sm rounded-lg bg-black/20 border border-border/50 focus:outline-none focus:border-accent placeholder:text-muted-foreground/60 w-48"
            />
          </div>
          {session?.user?.role === "ADMIN" && (
            <Button 
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              onClick={() => setIsModalOpen(true)}
            >
              <FolderPlus className="w-4 h-4 mr-2" />
              Nova Carteira
            </Button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((portfolio) => (
          <div
            key={portfolio.id}
            className={cn(
              "group relative p-6 rounded-2xl border border-border/50 glass-card transition-all duration-300",
              "hover:border-accent/40 hover:shadow-[0_0_20px_rgba(0,255,65,0.08)] cursor-pointer"
            )}
            onClick={() => router.push(`/carteiras/${portfolio.id}`)}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
                <Briefcase className="w-6 h-6 text-accent" />
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </div>

            <h3 className="text-lg font-bold mb-1 group-hover:text-accent transition-colors">
              {portfolio.name}
            </h3>
            <p className="text-sm text-muted-foreground line-clamp-2 mb-6">
              {portfolio.description || "Sem descrição definida."}
            </p>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-black/20 rounded-lg p-3 border border-border/30">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Users className="w-3 h-3" /> Membros
                </div>
                <span className="text-xl font-bold font-mono">{portfolio._count.members}</span>
              </div>
              <div className="bg-black/20 rounded-lg p-3 border border-border/30">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <ShieldCheck className="w-3 h-3" /> Clientes
                </div>
                <span className="text-xl font-bold font-mono">{portfolio._count.clients}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border/50 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-[10px] font-bold">
                  {portfolio.owner.name.charAt(0)}
                </div>
                <span className="text-muted-foreground">Resp: {portfolio.owner.name}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-accent/50 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full py-20 text-center border-2 border-dashed border-border/50 rounded-3xl">
            <Briefcase className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground">
              {search ? "Nenhuma carteira encontrada" : "Nenhuma carteira criada"}
            </h3>
            <p className="text-sm text-muted-foreground/60 mb-6">
              {search
                ? `Sem resultados para "${search}"`
                : "Crie a primeira carteira para começar a organizar seus clientes."}
            </p>
            {!search && session?.user?.role === "ADMIN" && (
              <Button
                variant="outline"
                className="border-accent/50 text-accent"
                onClick={() => setIsModalOpen(true)}
              >
                Criar Primeira Carteira
              </Button>
            )}
          </div>
        )}
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#1A1A1A] border-border/50">
          <DialogHeader>
            <DialogTitle>Nova Carteira de Clientes</DialogTitle>
            <DialogDescription>
              Crie uma carteira para organizar clientes e atribuir membros da equipe.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome da Carteira</Label>
              <Input
                id="name"
                placeholder="Ex: Carteira Alpha, Clientes SP..."
                className="bg-black/20 border-border/50 focus:border-accent"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição (Opcional)</Label>
              <Textarea
                id="description"
                placeholder="Dê contexto sobre este grupo de clientes..."
                className="bg-black/20 border-border/50 focus:border-accent min-h-[100px]"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Criar Carteira"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
