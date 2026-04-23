"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Shield, Trash2, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Permission {
  id: string;
  resourceType: "PORTFOLIO" | "CATEGORY" | "CLIENT";
  resourceId: string;
  actions: string[];
  expiresAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; role: string };
  grantedBy: { id: string; name: string } | null;
}

const RESOURCE_LABELS = {
  PORTFOLIO: "Carteira",
  CATEGORY: "Categoria",
  CLIENT: "Cliente",
};

const ACTION_COLORS: Record<string, string> = {
  VIEW: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  UPLOAD: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  DOWNLOAD: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  DELETE: "bg-destructive/10 text-destructive border-destructive/20",
  EDIT: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  MANAGE: "bg-accent/10 text-accent border-accent/20",
};

export function PermissionMatrix() {
  const queryClient = useQueryClient();

  const { data: permissions, isLoading } = useQuery<Permission[]>({
    queryKey: ["permissions"],
    queryFn: async () => {
      const res = await fetch("/api/permissions");
      if (!res.ok) throw new Error("Falha ao carregar permissões");
      return res.json();
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/permissions?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao revogar");
    },
    onSuccess: () => {
      toast.success("Permissão revogada");
      queryClient.invalidateQueries({ queryKey: ["permissions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!Array.isArray(permissions) || permissions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <div className="p-4 rounded-full bg-muted">
          <Shield className="w-8 h-8 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium">Nenhuma permissão granular</p>
          <p className="text-sm text-muted-foreground mt-1">
            Conceda permissões específicas aos usuários para controle fino de acesso.
          </p>
        </div>
      </div>
    );
  }

  // Agrupar por usuário
  const grouped = permissions.reduce<Record<string, Permission[]>>((acc, p) => {
    const key = p.user.id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([userId, userPerms]) => {
        const user = userPerms[0].user;
        return (
          <div key={userId} className="rounded-xl border border-border glass p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-full bg-accent/20 text-accent text-xs font-bold">
                {user.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </div>
              <div>
                <p className="text-sm font-medium">{user.name}</p>
                <p className="text-xs text-muted-foreground">{user.email} · {user.role}</p>
              </div>
            </div>

            <div className="space-y-2">
              {userPerms.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-background/50 border border-border/50 hover:border-accent/20 transition-all"
                >
                  <Badge variant="outline" className="shrink-0 text-xs">
                    {RESOURCE_LABELS[p.resourceType]}
                  </Badge>

                  <span className="text-xs text-muted-foreground font-mono truncate flex-1">
                    {p.resourceId.slice(0, 8)}...
                  </span>

                  <div className="flex gap-1 flex-wrap">
                    {p.actions.map((action) => (
                      <Badge
                        key={action}
                        variant="outline"
                        className={cn("text-xs", ACTION_COLORS[action] || "")}
                      >
                        {action}
                      </Badge>
                    ))}
                  </div>

                  {p.expiresAt && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      Expira: {new Date(p.expiresAt).toLocaleDateString("pt-BR")}
                    </span>
                  )}

                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 h-7 w-7 text-destructive hover:bg-destructive/10"
                    onClick={() => revokeMutation.mutate(p.id)}
                    disabled={revokeMutation.isPending}
                    aria-label="Revogar permissão"
                  >
                    {revokeMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
