import type { Metadata } from "next";
import { Prisma } from "@prisma/client";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { PageContainer } from "@/components/layout/PageContainer";
import { KPICard } from "@/components/dashboard/KPICard";
import { AlertBanner } from "@/components/dashboard/AlertBanner";
import { ExpiringDocuments } from "@/components/dashboard/ExpiringDocuments";
import { DocumentsChart } from "@/components/dashboard/DocumentsChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils/formatters";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard · Renova" };

export const revalidate = 300;

interface ComplianceRow {
  client_id: string;
  nome_razao_social: string;
  total_documents: number | bigint;
  completed_documents: number | bigint;
  compliance_pct: number | string;
  last_upload_at: Date | string | null;
}

interface OverdueRow {
  document_id: string;
  file_name: string;
  category_name: string | null;
  client_name: string;
  days_overdue: number | bigint;
}

interface DashboardStats {
  total: number;
  clients: number;
  expiring: number;
  expired: number;
  complianceRate: number | null;
  complianceAvailable: boolean;
  expiringDocuments: Array<{
    id: string;
    fileName: string;
    dueDate: Date | null;
    documentType: string;
    client: { id: string; nomeRazaoSocial: string };
  }>;
  documentsByType: Array<{
    documentType: string;
    _count: { _all: number };
  }>;
  compliance: ComplianceRow[];
  overdueSummary: OverdueRow[];
}

async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const { prisma } = await import("@/lib/db");
  const accessibleClientIds = await getAccessibleClientIds(userId);

  if (accessibleClientIds.length === 0) {
    return {
      total: 0,
      clients: 0,
      expiring: 0,
      expired: 0,
      complianceRate: null,
      complianceAvailable: true,
      expiringDocuments: [],
      documentsByType: [],
      compliance: [],
      overdueSummary: [],
    };
  }

  let compliance: ComplianceRow[] = [];
  let overdueSummary: OverdueRow[] = [];
  let complianceRate: number | null = null;
  let complianceAvailable = true;
  try {
    const [complianceRows, overdueRows, totals] = await Promise.all([
      prisma.$queryRaw<ComplianceRow[]>(Prisma.sql`
        SELECT client_id, nome_razao_social, total_documents,
          completed_documents, compliance_pct, last_upload_at
        FROM mv_client_compliance
        WHERE client_id IN (${Prisma.join(accessibleClientIds)})
        ORDER BY compliance_pct ASC
        LIMIT 5
      `),
      prisma.$queryRaw<OverdueRow[]>(Prisma.sql`
        SELECT document_id, file_name, category_name, client_name, days_overdue
        FROM mv_overdue_summary
        WHERE client_id IN (${Prisma.join(accessibleClientIds)})
        ORDER BY days_overdue DESC
        LIMIT 5
      `),
      prisma.$queryRaw<
        Array<{ total_documents: bigint; completed_documents: bigint }>
      >(Prisma.sql`
        SELECT
          COALESCE(SUM(total_documents), 0)::bigint AS total_documents,
          COALESCE(SUM(completed_documents), 0)::bigint AS completed_documents
        FROM mv_client_compliance
        WHERE client_id IN (${Prisma.join(accessibleClientIds)})
      `),
    ]);
    compliance = complianceRows;
    overdueSummary = overdueRows;

    const totalDocuments = Number(totals[0]?.total_documents ?? 0);
    const completedDocuments = Number(totals[0]?.completed_documents ?? 0);
    complianceRate =
      totalDocuments > 0
        ? Math.round((completedDocuments / totalDocuments) * 100)
        : null;
  } catch (error) {
    console.warn("Dashboard compliance summaries are unavailable:", error);
    complianceAvailable = false;
  }

  const now = new Date();
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);

  const [
    total,
    clients,
    expiring,
    expired,
    expiringDocuments,
    documentsByType,
  ] = await Promise.all([
    prisma.document.count({
      where: { clientId: { in: accessibleClientIds }, archived: false },
    }),
    prisma.client.count({
      where: { id: { in: accessibleClientIds }, isActive: true },
    }),
    prisma.document.count({
      where: {
        clientId: { in: accessibleClientIds },
        dueDate: { gte: now, lte: in7Days },
        status: { not: "CONCLUIDO" },
        archived: false,
      },
    }),
    prisma.document.count({
      where: {
        clientId: { in: accessibleClientIds },
        dueDate: { lt: now },
        status: { not: "CONCLUIDO" },
        archived: false,
      },
    }),
    prisma.document.findMany({
      where: {
        clientId: { in: accessibleClientIds },
        dueDate: { lte: in7Days },
        status: { not: "CONCLUIDO" },
        archived: false,
      },
      select: {
        id: true,
        fileName: true,
        dueDate: true,
        documentType: true,
        client: { select: { id: true, nomeRazaoSocial: true } },
      },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    prisma.document.groupBy({
      by: ["documentType"],
      where: { clientId: { in: accessibleClientIds }, archived: false },
      _count: { _all: true },
    }),
  ]);

  return {
    total,
    clients,
    expiring,
    expired,
    complianceRate,
    complianceAvailable,
    expiringDocuments,
    documentsByType: documentsByType
      .map((item) => ({
        documentType: item.documentType,
        _count: { _all: item._count._all },
      }))
      .sort((a, b) => b._count._all - a._count._all),
    compliance,
    overdueSummary,
  };
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) return null;

  const stats = await getDashboardStats(session.user.id);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const firstName = session.user.name?.trim().split(/\s+/)[0] || "bem-vindo";

  return (
    <PageContainer
      title="Dashboard"
      description={`${greeting}, ${firstName}. Acompanhe documentos, prazos e clientes · ${formatDate(new Date())}`}
      actions={
        <>
          <Button
            variant="outline"
            render={<Link href="/documentos" />}
            className="min-h-10"
          >
            <FileText aria-hidden="true" />
            Documentos
          </Button>
          <Button render={<Link href="/clientes" />} className="min-h-10">
            <Users aria-hidden="true" />
            Clientes
          </Button>
        </>
      }
    >
      <AlertBanner count={stats.expiring} />

      <section
        aria-label="Indicadores gerais"
        className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <KPICard
          label="Documentos ativos"
          value={stats.total}
          icon={FileText}
          delta="Não arquivados"
        />
        <KPICard
          label="Clientes ativos"
          value={stats.clients}
          icon={Users}
          delta="No seu escopo de acesso"
        />
        <KPICard
          label="Vencendo em 7 dias"
          value={stats.expiring}
          icon={Clock3}
          variant={stats.expiring > 0 ? "warning" : "default"}
          delta="Pendências próximas"
        />
        <KPICard
          label="Documentos vencidos"
          value={stats.expired}
          icon={AlertCircle}
          variant={stats.expired > 0 ? "warning" : "default"}
          delta="Prazo ultrapassado"
        />
        <KPICard
          label="Compliance documental"
          value={
            stats.complianceAvailable && stats.complianceRate !== null
              ? `${stats.complianceRate}%`
              : "—"
          }
          icon={CheckCircle2}
          variant={
            stats.complianceAvailable && stats.complianceRate !== null
              ? "success"
              : "default"
          }
          delta={
            !stats.complianceAvailable
              ? "Resumo indisponível"
              : stats.complianceRate === null
                ? "Sem documentos para calcular"
                : "Documentos concluídos"
          }
        />
      </section>

      {stats.clients === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Users
              className="h-10 w-10 text-muted-foreground"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-semibold">Nenhum cliente no seu escopo</h2>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                Quando clientes forem vinculados ao seu acesso, os indicadores e
                prazos aparecerão aqui.
              </p>
            </div>
            <Button
              variant="outline"
              render={<Link href="/clientes" />}
              className="mt-1"
            >
              Acessar clientes
              <ArrowUpRight aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2
                className="h-5 w-5 text-accent"
                aria-hidden="true"
              />
              Compliance documental
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Clientes com menor percentual de documentos concluídos.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {!stats.complianceAvailable ? (
              <p
                className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground"
                role="status"
              >
                O resumo de compliance está temporariamente indisponível.
              </p>
            ) : stats.compliance.length > 0 ? (
              stats.compliance.map((client) => {
                const percentage = Math.min(
                  100,
                  Math.max(0, Number(client.compliance_pct) || 0)
                );
                return (
                  <Link
                    key={client.client_id}
                    href={`/clientes/${client.client_id}`}
                    className="group flex min-w-0 items-center justify-between gap-4 rounded-xl border border-border/60 p-4 transition-colors hover:border-accent/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold group-hover:text-accent">
                        {client.nome_razao_social}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Último envio:{" "}
                        {client.last_upload_at
                          ? formatDate(client.last_upload_at)
                          : "Nenhum"}
                      </p>
                      <div
                        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label={`Compliance de ${client.nome_razao_social}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percentage}
                      >
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            percentage < 50 ? "bg-destructive" : "bg-accent"
                          )}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-lg font-bold tabular-nums",
                        percentage < 50 ? "text-destructive" : "text-foreground"
                      )}
                    >
                      {percentage}%
                    </span>
                  </Link>
                );
              })
            ) : (
              <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                Ainda não há documentos suficientes para exibir um resumo por
                cliente.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle
                className="h-5 w-5 text-warning"
                aria-hidden="true"
              />
              Maiores atrasos
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Documentos vencidos que precisam de atenção.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {!stats.complianceAvailable ? (
              <p
                className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground"
                role="status"
              >
                O resumo de atrasos está temporariamente indisponível.
              </p>
            ) : stats.overdueSummary.length > 0 ? (
              stats.overdueSummary.map((document) => (
                <Link
                  key={document.document_id}
                  href={`/documentos/${document.document_id}`}
                  className="block rounded-xl border border-warning/20 bg-warning/5 p-4 transition-colors hover:border-warning/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-xs font-semibold text-warning">
                      {document.category_name || "Sem categoria"}
                    </span>
                    <span className="shrink-0 rounded-full bg-warning/10 px-2 py-1 text-xs font-semibold text-warning">
                      {Number(document.days_overdue)}d em atraso
                    </span>
                  </div>
                  <p className="mt-2 truncate text-sm font-semibold">
                    {document.client_name}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {document.file_name}
                  </p>
                </Link>
              ))
            ) : (
              <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                Nenhum documento vencido foi encontrado.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock3 className="h-5 w-5 text-accent" aria-hidden="true" />
              Próximos vencimentos
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Acompanhe os prazos mais próximos dos clientes no seu escopo.
            </p>
          </CardHeader>
          <CardContent>
            <ExpiringDocuments documents={stats.expiringDocuments} />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5 text-accent" aria-hidden="true" />
              Documentos por tipo
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Distribuição dos documentos ativos no seu escopo.
            </p>
          </CardHeader>
          <CardContent>
            {stats.documentsByType.length > 0 ? (
              <DocumentsChart data={stats.documentsByType} />
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Ainda não há documentos para exibir no gráfico.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
