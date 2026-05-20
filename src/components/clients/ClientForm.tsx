"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientSchema, type ClientInput } from "@/lib/validators/client";

interface ClientFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultValues?: Partial<ClientInput> & { id?: string; extraMetadata?: any };
  mode?: "create" | "edit";
}

export function ClientForm({ open, onOpenChange, defaultValues, mode = "create" }: ClientFormProps) {
  const queryClient = useQueryClient();
  const [isLookingUp, setIsLookingUp] = useState(false);

  const { data: users, isLoading: isLoadingUsers } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["users-select"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Falha ao carregar usuários");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ClientInput>({
    resolver: zodResolver(ClientSchema) as any,
    defaultValues: {
      ...(defaultValues as any),
      regime: defaultValues?.extraMetadata?.regime || "NORMAL",
    },
  });

  const cnpjValue = watch("cnpj");

  const handleLookup = async () => {
    if (!cnpjValue || cnpjValue.replace(/\D/g, "").length !== 14) {
      toast.error("Formato de CNPJ inválido para consulta");
      return;
    }

    setIsLookingUp(true);
    try {
      const cleanCnpj = cnpjValue.replace(/\D/g, "");
      const res = await fetch(`/api/clients/lookup/${cleanCnpj}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erro ao consultar CNPJ");
      }

      // Preencher campos
      setValue("nomeRazaoSocial", data.razaoSocial);
      if (data.nomeFantasia) setValue("nomeFantasia", data.nomeFantasia);
      if (data.email) setValue("email", data.email);
      if (data.telefone) setValue("telefone", data.telefone);
      
      toast.success("Dados preenchidos via Receita Federal!");
    } catch (error: any) {
      toast.error(error.message || "Erro na consulta");
    } finally {
      setIsLookingUp(false);
    }
  };

  const mutation = useMutation({
    mutationFn: async (data: ClientInput) => {
      const url = mode === "edit" && defaultValues?.id
        ? `/api/clients/${defaultValues.id}`
        : "/api/clients";
      const method = mode === "edit" ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          extraMetadata: {
            ...(defaultValues?.extraMetadata as any || {}),
            regime: data.regime
          }
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Erro ao salvar cliente");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success(mode === "edit" ? "Cliente atualizado!" : "Cliente cadastrado!");
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      reset();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        role="dialog"
        aria-modal="true"
        aria-labelledby="client-form-title"
        className="max-w-md"
      >
        <DialogHeader>
          <DialogTitle id="client-form-title">
            {mode === "edit" ? "Editar Cliente" : "Novo Cliente"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
          <div>
            <Label htmlFor="client-razao">Razão Social *</Label>
            <Input
              id="client-razao"
              className="mt-1.5"
              placeholder="Empresa Ltda."
              {...register("nomeRazaoSocial")}
            />
            {errors.nomeRazaoSocial && (
              <p className="text-xs text-destructive mt-1">{errors.nomeRazaoSocial.message}</p>
            )}
          </div>
          
          <div>
            <Label htmlFor="client-fantasia">Nome Fantasia</Label>
            <Input
              id="client-fantasia"
              className="mt-1.5"
              placeholder="Nome da Marca"
              {...register("nomeFantasia")}
            />
          </div>

          <div>
            <Label htmlFor="client-cnpj">CNPJ *</Label>
            <div className="flex gap-2 mt-1.5">
              <Input
                id="client-cnpj"
                className="font-mono flex-1"
                placeholder="00.000.000/0001-00"
                {...register("cnpj")}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleLookup}
                disabled={isLookingUp || mode === "edit"}
                title="Consultar na Receita Federal"
                className="shrink-0 h-10 w-10"
              >
                {isLookingUp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
              </Button>
            </div>
            {errors.cnpj && (
              <p className="text-xs text-destructive mt-1">{errors.cnpj.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="client-email">E-mail</Label>
              <Input
                id="client-email"
                type="email"
                className="mt-1.5"
                placeholder="contato@empresa.com"
                {...register("email")}
              />
            </div>
            <div>
              <Label htmlFor="client-tel">Telefone</Label>
              <Input
                id="client-tel"
                className="mt-1.5"
                placeholder="(11) 9999-9999"
                {...register("telefone")}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="client-responsible">Contador responsável *</Label>
            <Select
              value={watch("responsibleUserId")}
              onValueChange={(v) => setValue("responsibleUserId", v as string)}
            >
              <SelectTrigger id="client-responsible" className="mt-1.5">
                <SelectValue placeholder="Selecionar contador">
                  {(option) => {
                    if (!option) return "Selecionar contador";
                    const user = users?.find((u) => u.id === option.value);
                    return user ? user.name : option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {isLoadingUsers ? (
                  <div className="p-2 text-xs text-muted-foreground animate-pulse">Carregando...</div>
                ) : Array.isArray(users) ? (
                  users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))
                ) : (
                  <div className="p-2 text-xs text-destructive">Erro ao carregar lista</div>
                )}
              </SelectContent>
            </Select>
            {errors.responsibleUserId && (
              <p className="text-xs text-destructive mt-1">{errors.responsibleUserId.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="client-regime">Regime Tributário (v6.0) *</Label>
            <Select
              value={watch("regime")}
              onValueChange={(v) => setValue("regime", v as "SN" | "NORMAL")}
            >
              <SelectTrigger id="client-regime" className="mt-1.5 border-accent/30 focus:ring-accent/20">
                <SelectValue placeholder="Selecionar regime">
                  {(option) => {
                    if (!option) return "Selecionar regime";
                    const regimeLabels: Record<string, string> = {
                      SN: "Simples Nacional (SN)",
                      NORMAL: "Regime Normal (Lucro Presumido/Real)"
                    };
                    return regimeLabels[option.value] ?? option.value;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SN">Simples Nacional (SN)</SelectItem>
                <SelectItem value="NORMAL">Regime Normal (Lucro Presumido/Real)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground mt-1.5 leading-relaxed">
              Define automaticamente as fórmulas de ICMS Antecipado e ST na fronteira.
            </p>
            {errors.regime && (
              <p className="text-xs text-destructive mt-1">{errors.regime.message}</p>
            )}
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              id="client-cancel-btn"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
              id="client-save-btn"
              aria-busy={mutation.isPending}
            >
              {mutation.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Aguarde...</>
              ) : (
                mode === "edit" ? "Salvar alterações" : "Cadastrar"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
