"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Download } from "lucide-react";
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
      description={`${clients.length} clientes`}
      actions={
        <Button
          onClick={() => setFormOpen(true)}
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
          id="new-client-btn"
        >
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          Novo Cliente
        </Button>
      }
    >
      {/* Search */}
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="client-search"
            placeholder="CNPJ, razão social ou nome fantasia..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar clientes"
          />
        </div>
        <Button variant="outline" id="export-clients-btn">
          <Download className="w-4 h-4 mr-1.5" aria-hidden="true" /> Export CSV
        </Button>
      </div>

      <ClientList clients={clients} isLoading={isLoading} />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Onboarding de Cliente (A1-First)</DialogTitle>
          </DialogHeader>
          <OnboardingWizard onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
