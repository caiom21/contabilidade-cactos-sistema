"use client";

import { Briefcase } from "lucide-react";
import { PortfolioManager } from "@/components/portfolios/PortfolioManager";
import { PageContainer } from "@/components/layout/PageContainer";

export default function CarteirasPage() {
  return (
    <PageContainer>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 border border-accent/20">
            <Briefcase className="w-5 h-5 text-accent glow-sm" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Carteiras de Clientes</h1>
            <p className="text-sm text-muted-foreground">
              Gerencie carteiras para isolar o acesso multitenant entre contadores.
            </p>
          </div>
        </div>

        {/* Portfolio Manager */}
        <PortfolioManager />
      </div>
    </PageContainer>
  );
}
