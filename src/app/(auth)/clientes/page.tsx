"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Download, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/layout/PageContainer";
import { ClientList } from "@/components/clients/ClientList";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDebounce } from "@/hooks/useDebounce";

export default function ClientesPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients", debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      const res = await fetch(`/api/clients?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar clientes");
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  return (
    <PageContainer
      title="Clientes"
      description="Gerenciamento de carteira e onboarding automatizado"
      actions={
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => {/* Export Logic */}}
            className="h-10 px-4 text-[10px] font-black uppercase tracking-widest border-border/40 hover:bg-white/5 rounded-xl transition-all"
          >
            <Download className="w-4 h-4 mr-2 opacity-60" />
            Exportar CSV
          </Button>
          <Button
            onClick={() => setFormOpen(true)}
            className="h-10 px-6 bg-accent text-accent-foreground hover:bg-accent/90 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-accent/10 group"
          >
            <Plus className="w-4 h-4 mr-2 transition-transform group-hover:scale-110" />
            Novo Cliente
          </Button>
        </div>
      }
    >
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {/* Search Bar Standardized */}
        <div className="relative flex-1 w-full max-w-md group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-accent transition-colors" />
          <Input
            id="client-search"
            placeholder="CNPJ, Razão Social ou Nome Fantasia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-11 bg-card/40 border-border/40 focus:border-accent/40 focus:ring-accent/10 transition-all rounded-xl h-11 text-sm font-medium"
          />
        </div>

        <ClientList clients={clients} isLoading={isLoading} />

        <Dialog open={formOpen} onOpenChange={setFormOpen}>
          <DialogContent className="sm:max-w-[700px] bg-card/80 backdrop-blur-2xl border-white/10 p-0 overflow-hidden shadow-2xl">
            <OnboardingWizard onSuccess={() => setFormOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
