"use client";

import { useRouter } from "next/navigation";
import { ClientForm } from "@/components/clients/ClientForm";
import { PageContainer } from "@/components/layout/PageContainer";
import { Card } from "@/components/ui/card";
import { UserPlus } from "lucide-react";

export default function NovoClientePage() {
  const router = useRouter();

  return (
    <PageContainer 
      title="Novo Cliente" 
      description="Cadastre uma nova empresa no sistema"
    >
      <div className="max-w-2xl mx-auto py-10">
        <Card className="p-8 border-accent/20 bg-card/50 backdrop-blur-md">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center">
              <UserPlus className="w-6 h-6 text-accent" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Informações Básicas</h2>
              <p className="text-sm text-muted-foreground">Preencha os dados da empresa e vincule a um contador.</p>
            </div>
          </div>

          {/* 
              Usamos o ClientForm existente. 
              Como ele é um Dialog, ele abrirá imediatamente ao carregar esta página.
              Ao fechar ou salvar, redirecionamos para /clientes.
          */}
          <ClientForm 
            open={true} 
            onOpenChange={(open) => {
              if (!open) router.push("/clientes");
            }} 
          />
          
          <div className="text-center py-10 opacity-50">
            <p className="text-sm">Aguardando preenchimento do formulário...</p>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
