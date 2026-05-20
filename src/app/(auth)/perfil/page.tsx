"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, ShieldAlert, ShieldCheck, Fingerprint } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpdateProfileSchema, type UpdateProfileInput } from "@/lib/validators/user.schema";
import { getInitials } from "@/lib/utils/formatters";

export default function PerfilPage() {
  const { data: session, update } = useSession();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(UpdateProfileSchema),
    defaultValues: { name: session?.user?.name ?? "" },
  });

  const mutation = useMutation({
    mutationFn: async (data: UpdateProfileInput) => {
      const res = await fetch(`/api/users/${session?.user?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar perfil");
      return res.json();
    },
    onSuccess: (updated) => {
      toast.success("Perfil atualizado!");
      update({ name: updated.name });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const ROLE_LABELS: Record<string, string> = {
    ADMIN: "Administrador",
    ACCOUNTANT: "Contador",
    AUXILIARY: "Auxiliar",
  };

  return (
    <PageContainer title="Meu Perfil" description="Gerencie suas informações pessoais">
      <div className="max-w-lg">
        {/* Avatar */}
        <div className="flex items-center gap-5 mb-8 p-5 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-center w-16 h-16 rounded-full bg-accent/20 text-accent text-xl font-bold shrink-0">
            {getInitials(session?.user?.name ?? "U")}
          </div>
          <div>
            <p className="font-semibold text-base">{session?.user?.name}</p>
            <p className="text-sm text-muted-foreground">{session?.user?.email}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {ROLE_LABELS[session?.user?.role ?? ""] ?? session?.user?.role}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
          <div>
            <Label htmlFor="profile-name">Nome completo</Label>
            <Input id="profile-name" className="mt-1.5" {...register("name")} />
            {errors.name && (
              <p className="text-xs text-destructive mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="profile-email">E-mail</Label>
            <Input
              id="profile-email"
              type="email"
              className="mt-1.5"
              value={session?.user?.email ?? ""}
              disabled
            />
          </div>

          <div>
            <Label htmlFor="profile-current-pw">Senha atual (para alterar senha)</Label>
            <Input
              id="profile-current-pw"
              type="password"
              className="mt-1.5"
              {...register("currentPassword")}
              placeholder="••••••••••••"
            />
          </div>

          <div>
            <Label htmlFor="profile-new-pw">Nova senha</Label>
            <Input
              id="profile-new-pw"
              type="password"
              className="mt-1.5"
              {...register("newPassword")}
              placeholder="Deixe em branco para não alterar"
            />
          </div>

          <Button
            type="submit"
            disabled={mutation.isPending}
            className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
            id="save-profile-btn"
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Salvando...</>
            ) : (
              "Salvar alterações"
            )}
          </Button>
        </form>

        <div className="my-10 h-[1px] w-full bg-border opacity-10" />
      </div>
    </PageContainer>
  );
}
