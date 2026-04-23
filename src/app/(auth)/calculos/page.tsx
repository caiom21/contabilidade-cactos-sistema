"use client";

import { Calculator } from "lucide-react";
import { CalculationSheet } from "@/components/calculations/CalculationSheet";
import { CalculationList } from "@/components/calculations/CalculationList";
import { PageContainer } from "@/components/layout/PageContainer";

export default function CalculosPage() {
  return (
    <PageContainer>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 border border-accent/20">
              <Calculator className="w-5 h-5 text-accent glow-sm" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Cálculos Tributários</h1>
              <p className="text-sm text-muted-foreground">
                Simule e aprove cálculos com snapshot imutável da fórmula aplicada.
              </p>
            </div>
          </div>
        </div>

        {/* Formulário de Cálculo */}
        <div className="rounded-xl border border-border glass p-6">
          <h2 className="text-base font-bold mb-4">Novo Cálculo</h2>
          <CalculationSheet />
        </div>

        {/* Lista de Cálculos */}
        <div>
          <h2 className="text-base font-bold mb-4">Histórico de Cálculos</h2>
          <CalculationList />
        </div>
      </div>
    </PageContainer>
  );
}
