"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateUserSchema, UpdateUserSchema } from "@/lib/validators/user.schema";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useEffect, useState } from "react";
import { Loader2, Layers } from "lucide-react";
import { toast } from "sonner";

interface UserFormProps {
  user?: any;
  onSuccess: () => void;
}

export function UserForm({ user, onSuccess }: UserFormProps) {
  const [loading, setLoading] = useState(false);
  const [sectors, setSectors] = useState<any[]>([]);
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
      sectorIds: user.sectors?.map((s: any) => s.sectorId) || [],
    } : {
      role: Role.USUARIO_COMUM,
      sectorIds: [],
    },
  });

  const selectedRole = watch("role");
  const selectedSectorIds = watch("sectorIds") || [];

  useEffect(() => {
    async function fetchSectors() {
      try {
        const res = await fetch("/api/admin/sectors");
        const data = await res.json();
        if (res.ok) setSectors(data);
      } catch (error) {
        console.error("Erro ao carregar setores");
      }
    }
    fetchSectors();
  }, []);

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

  const toggleSector = (id: string) => {
    const current = [...selectedSectorIds];
    const index = current.indexOf(id);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(id);
    }
    setValue("sectorIds", current, { shouldValidate: true });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4 max-h-[70vh] overflow-y-auto custom-scrollbar px-1">
      <div className="space-y-2">
        <Label htmlFor="user-name">Nome Completo</Label>
        <Input
          id="user-name"
          placeholder="Ex: João Silva"
          {...register("name")}
          className="bg-muted/50 border-input"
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
              className="bg-muted/50 border-input"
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
              className="bg-muted/50 border-input"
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
          <SelectTrigger className="bg-muted/50 border-input">
            <SelectValue placeholder="Selecione um papel">
              {(option) => {
                if (!option) return "Selecione um papel";
                const roleLabels: Record<string, string> = {
                  MASTER: "Master (Dono)",
                  ADMIN: "Administrador",
                  GERENTE: "Gerente",
                  COORDENADOR: "Coordenador",
                  USUARIO_COMUM: "Usuário Comum",
                  ATENDE: "Atendente"
                };
                return roleLabels[option.value] ?? option.value;
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="bg-card border-border/50">
            <SelectItem value={Role.MASTER}>Master (Dono)</SelectItem>
            <SelectItem value={Role.ADMIN}>Administrador</SelectItem>
            <SelectItem value={Role.GERENTE}>Gerente</SelectItem>
            <SelectItem value={Role.COORDENADOR}>Coordenador</SelectItem>
            <SelectItem value={Role.USUARIO_COMUM}>Usuário Comum</SelectItem>
            <SelectItem value={Role.ATENDE}>Atendente</SelectItem>
          </SelectContent>
        </Select>
        {errors.role && <p className="text-xs text-destructive">{errors.role.message as string}</p>}
      </div>

      <div className="space-y-3 pt-2">
        <Label className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-accent" />
          Atribuição de Setores
        </Label>
        <div className="grid grid-cols-1 gap-2 p-3 rounded-lg bg-muted/30 border border-border/30">
          {sectors.map((s) => (
            <div key={s.id} className="flex items-center space-x-2">
              <Checkbox 
                id={`sector-${s.id}`} 
                checked={selectedSectorIds.includes(s.id)}
                onCheckedChange={() => toggleSector(s.id)}
              />
              <label 
                htmlFor={`sector-${s.id}`}
                className="text-sm font-medium leading-none cursor-pointer"
              >
                {s.name}
              </label>
            </div>
          ))}
          {sectors.length === 0 && (
            <p className="text-xs text-muted-foreground italic">Carregando setores...</p>
          )}
        </div>
      </div>

      <div className="pt-4">
        <Button
          type="submit"
          className="w-full bg-accent text-accent-foreground hover:bg-accent-dim font-bold"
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
