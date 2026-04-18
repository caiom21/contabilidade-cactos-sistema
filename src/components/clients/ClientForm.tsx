"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientSchema, type ClientInput } from "@/lib/validators/client";

interface ClientFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultValues?: Partial<ClientInput> & { id?: string };
  mode?: "create" | "edit";
}

export function ClientForm({ open, onOpenChange, defaultValues, mode = "create" }: ClientFormProps) {
  const queryClient = useQueryClient();

  const { data: users } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["users-select"],
    queryFn: () => fetch("/api/users").then((r) => r.json()),
    staleTime: 5 * 60 * 1000,
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ClientInput>({
    resolver: zodResolver(ClientSchema),
    defaultValues: defaultValues ?? {},
  });

  const mutation = useMutation({
    mutationFn: async (data: ClientInput) => {
      const url = mode === "edit" && defaultValues?.id
        ? `/api/clients/${defaultValues.id}`
        : "/api/clients";
      const method = mode === "edit" ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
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
            <Label htmlFor="client-cnpj">CNPJ *</Label>
            <Input
              id="client-cnpj"
              className="mt-1.5 font-mono"
              placeholder="00.000.000/0001-00"
              {...register("cnpj")}
            />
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
              defaultValue={defaultValues?.responsibleUserId}
              onValueChange={(v) => setValue("responsibleUserId", v as string)}
            >
              <SelectTrigger id="client-responsible" className="mt-1.5">
                <SelectValue placeholder="Selecionar contador" />
              </SelectTrigger>
              <SelectContent>
                {users?.map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.responsibleUserId && (
              <p className="text-xs text-destructive mt-1">{errors.responsibleUserId.message}</p>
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
