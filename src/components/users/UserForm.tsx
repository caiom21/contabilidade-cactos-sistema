"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateUserSchema, CreateUserInput, UpdateUserSchema, UpdateUserInput } from "@/lib/validators/user.schema";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface UserFormProps {
  user?: any;
  onSuccess: () => void;
}

export function UserForm({ user, onSuccess }: UserFormProps) {
  const [loading, setLoading] = useState(false);
  const isEditing = !!user;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(isEditing ? UpdateUserSchema : CreateUserSchema),
    defaultValues: user ? {
      name: user.name,
      role: user.role,
      isActive: user.isActive,
    } : {
      role: Role.AUXILIARY,
    },
  });

  const selectedRole = watch("role");

  async function onSubmit(data: any) {
    setLoading(true);
    try {
      const url = isEditing ? `/api/users/${user.id}` : "/api/users";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao salvar usuário");
      }

      toast.success(isEditing ? "Usuário atualizado com sucesso" : "Usuário criado com sucesso");
      onSuccess();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
      <div className="space-y-2">
        <Label htmlFor="user-name">Nome Completo</Label>
        <Input
          id="user-name"
          placeholder="Ex: João Silva"
          {...register("name")}
          aria-invalid={!!errors.name}
        />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message as string}</p>}
      </div>

      {!isEditing && (
        <>
          <div className="space-y-2">
            <Label htmlFor="user-email">E-mail</Label>
            <Input
              id="user-email"
              type="email"
              placeholder="email@cactos.com.br"
              {...register("email")}
              aria-invalid={!!errors.email}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message as string}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="user-password">Senha Temporária</Label>
            <Input
              id="user-password"
              type="password"
              placeholder="••••••••••••"
              {...register("password")}
              aria-invalid={!!errors.password}
            />
            {errors.password && <p className="text-xs text-destructive">{errors.password.message as string}</p>}
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="user-role">Papel / Nível de Acesso</Label>
        <Select
          value={selectedRole}
          onValueChange={(val) => setValue("role", val as Role)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecione um papel" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={Role.ADMIN}>Administrador</SelectItem>
            <SelectItem value={Role.ACCOUNTANT}>Contador</SelectItem>
            <SelectItem value={Role.AUXILIARY}>Auxiliar</SelectItem>
          </SelectContent>
        </Select>
        {errors.role && <p className="text-xs text-destructive">{errors.role.message as string}</p>}
      </div>

      <div className="pt-4">
        <Button
          type="submit"
          className="w-full bg-accent text-[#1A1A1A] hover:bg-accent-dim"
          disabled={loading}
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvando...</>
          ) : (
            isEditing ? "Salvar Alterações" : "Criar Usuário"
          )}
        </Button>
      </div>
    </form>
  );
}
