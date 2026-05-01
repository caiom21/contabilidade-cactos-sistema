"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { Rocket } from "lucide-react";

export default function NovoClientePage() {
  return (
    <PageContainer
      title="Onboarding de Cliente"
      description="Cadastre uma nova empresa com certificado digital A1"
    >
      <div className="max-w-2xl mx-auto py-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
            <Rocket className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Novo Cliente</h2>
            <p className="text-sm text-muted-foreground">
              Preencha as etapas abaixo para cadastrar e ativar um novo cliente.
            </p>
          </div>
        </div>

        <OnboardingWizard />
      </div>
    </PageContainer>
  );
}