"use client";

import { Shield } from "lucide-react";
import { PermissionMatrix } from "@/components/permissions/PermissionMatrix";
import { PageContainer } from "@/components/layout/PageContainer";

export default function PermissoesPage() {
  return (
    <PageContainer>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 border border-accent/20">
            <Shield className="w-5 h-5 text-accent glow-sm" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Permissões Granulares</h1>
            <p className="text-sm text-muted-foreground">
              Controle de acesso por recurso: carteira, categoria e cliente.
            </p>
          </div>
        </div>

        {/* Permission Matrix */}
        <PermissionMatrix />
      </div>
    </PageContainer>
  );
}
