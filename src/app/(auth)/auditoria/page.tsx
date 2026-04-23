import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
// prisma import moved inside page to avoid build errors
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
import { formatDateTime } from "@/lib/utils/formatters";

export const metadata: Metadata = { title: "Auditoria" };

const ACTION_COLORS: Record<string, "success" | "warning" | "error" | "info" | "outline"> = {
  CREATE: "success",
  UPDATE: "warning",
  DELETE: "error",
  READ: "outline",
  DOWNLOAD: "info",
  LOGIN: "info",
};

export default async function AuditoriaPage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/dashboard");

  const { prisma } = await import("@/lib/db");
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  return (
    <PageContainer
      title="Log de Auditoria"
      description="Registro imutável de todas as ações do sistema"
    >
      <div className="rounded-xl border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data/Hora</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead>Ação</TableHead>
              <TableHead>Entidade</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log: any) => (
              <TableRow key={log.id}>
                <TableCell className="text-sm font-mono text-muted-foreground whitespace-nowrap">
                  {formatDateTime(log.createdAt)}
                </TableCell>
                <TableCell className="text-sm font-medium">
                  {log.user?.name || log.user?.email || "Sistema"}
                </TableCell>
                <TableCell>
                  <Badge variant={ACTION_COLORS[log.action] ?? "outline"}>
                    {log.action}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">{log.resource}</TableCell>
                <TableCell className="text-xs text-muted-foreground font-mono">
                  {log.ipAddress ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </PageContainer>
  );
}
