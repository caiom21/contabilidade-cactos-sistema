"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ArrowLeft } from "lucide-react";
import { CactusIcon } from "@/components/shared/CactusIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

const schema = z.object({ email: z.string().email("E-mail inválido") });
type Form = z.infer<typeof schema>;

export default function RecuperarSenhaPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(data: Form) {
    // TODO: call /api/auth/forgot-password
    await new Promise((r) => setTimeout(r, 800));
    setSent(true);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-accent shadow-lg shadow-accent/30">
            <CactusIcon className="w-8 h-8 text-[#1A1A1A]" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold">Recuperar Senha</h1>
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-md">
          {sent ? (
            <div className="text-center space-y-3">
              <p className="font-medium">E-mail enviado!</p>
              <p className="text-sm text-muted-foreground">
                Verifique sua caixa de entrada e siga as instruções para redefinir sua senha.
              </p>
              <Button variant="outline" render={<Link href="/login" />} className="w-full mt-4">
                Voltar ao login
              </Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-6">
                Informe seu e-mail para receber o link de recuperação.
              </p>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="recover-email">E-mail</Label>
                  <Input
                    id="recover-email"
                    type="email"
                    placeholder="usuario@cactos.com.br"
                    className="mt-1.5"
                    {...register("email")}
                    aria-invalid={!!errors.email}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive mt-1">{errors.email.message}</p>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-accent text-[#1A1A1A] hover:bg-accent-dim"
                  id="recover-submit-btn"
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Enviando...</>
                  ) : (
                    "Enviar link"
                  )}
                </Button>
              </form>
            </>
          )}
        </div>

        <Button variant="ghost" render={<Link href="/login" />} className="w-full">
          <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" /> Voltar ao login
        </Button>
      </div>
    </main>
  );
}
