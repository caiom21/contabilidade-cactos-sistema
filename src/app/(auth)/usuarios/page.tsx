import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
// prisma import moved inside handlers to avoid build errors
import { PageContainer } from "@/components/layout/PageContainer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils/formatters";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsuariosPage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/dashboard");

  const { prisma } = await import("@/lib/db");
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      mfaEnabled: true,
      createdAt: true,
      lastLoginAt: true,
      _count: { select: { clients: true } },
    },
  });

  const ROLE_LABELS = {
    ADMIN: "Admin",
    ACCOUNTANT: "Contador",
    AUXILIARY: "Auxiliar",
  };

  return (
    <PageContainer
      title="Usuários"
      description={`${users.length} usuários`}
      actions={
        <Button
          className="bg-accent text-[#1A1A1A] hover:bg-accent-dim"
          id="new-user-btn"
        >
          + Novo Usuário
        </Button>
      }
    >
      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Usuário</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>MFA</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Último acesso</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={u.role === "ADMIN" ? "success" : "outline"}>
                    {ROLE_LABELS[u.role]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={u.mfaEnabled ? "success" : "warning"}>
                    {u.mfaEnabled ? "Ativo" : "Inativo"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={u.isActive ? "success" : "outline"}>
                    {u.isActive ? "Ativo" : "Desativado"}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Nunca"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" id={`edit-user-${u.id}`}>Editar</Button>
                    {u.isActive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        id={`deactivate-user-${u.id}`}
                      >
                        Desativar
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </PageContainer>
  );
}
