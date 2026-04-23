import { Suspense } from "react";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { PageContainer } from "@/components/layout/PageContainer";
import { KPICard } from "@/components/dashboard/KPICard";
import { AlertBanner } from "@/components/dashboard/AlertBanner";
import { ExpiringDocuments } from "@/components/dashboard/ExpiringDocuments";
import { DocumentsChart } from "@/components/dashboard/DocumentsChart";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FileText,
  Users,
  Clock,
  CheckCircle2,
  TrendingDown,
  AlertCircle,
  Zap
} from "lucide-react";
import { formatDate } from "@/lib/utils/formatters";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";

export const metadata: Metadata = { title: "Dashboard · Cactos v5.0" };

// v5.0 — Revalidação a cada 5 minutos
export const revalidate = 300;

async function getDashboardStats(userId: string) {
  const { prisma } = await import("@/lib/db");
  
  // v5.0 — Filtrar por clientes acessíveis (Multitenancy)
  const accessibleClientIds = await getAccessibleClientIds(userId);
  
  if (accessibleClientIds.length === 0) {
    return {
      totalDocuments: 0,
      totalClients: 0,
      expiringCount: 0,
      inDayPercentage: 100,
      documentsByCategory: [],
      expiringDocuments: [],
      compliance: [],
      overdueSummary: [],
    };
  }

  const clientFilter = accessibleClientIds.map((id) => `'${id}'`).join(",");

  // v5.0 — Tentar usar materialized views (mv_client_compliance e mv_overdue_summary)
  let compliance: any[] = [];
  let overdueSummary: any[] = [];
  try {
    compliance = await prisma.$queryRawUnsafe(
      `SELECT * FROM mv_client_compliance WHERE client_id IN (${clientFilter}) ORDER BY compliance_pct ASC LIMIT 5`
    );
    overdueSummary = await prisma.$queryRawUnsafe(
      `SELECT * FROM mv_overdue_summary WHERE client_id IN (${clientFilter}) ORDER BY days_overdue DESC LIMIT 5`
    );
  } catch (e) {
    console.warn("Materialized views not ready, fallback to direct queries.");
  }

  const now = new Date();
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);

  const [total, clients, expiring, expired, expiringDocuments, autoDrafts] = await Promise.all([
    prisma.document.count({ where: { clientId: { in: accessibleClientIds }, archived: false } }),
    prisma.client.count({ where: { id: { in: accessibleClientIds }, isActive: true } }),
    prisma.document.count({
      where: {
        clientId: { in: accessibleClientIds },
        dueDate: { gte: now, lte: in7Days },
        status: { not: "CONCLUIDO" },
        archived: false
      },
    }),
    prisma.document.count({
      where: { 
        clientId: { in: accessibleClientIds },
        dueDate: { lt: now }, 
        status: { not: "CONCLUIDO" },
        archived: false
      },
    }),
    prisma.document.findMany({
      where: {
        clientId: { in: accessibleClientIds },
        dueDate: { lte: in7Days },
        status: { not: "CONCLUIDO" },
        archived: false
      },
      include: { 
        client: { select: { id: true, nomeRazaoSocial: true } },
        category: { select: { id: true, name: true } }
      },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    prisma.calculationSheet.count({
      where: {
        clientId: { in: accessibleClientIds },
        status: "DRAFT",
        notes: { contains: "Automação v6.0" }
      }
    })
  ]);

  const inDay = total > 0 ? Math.round(((total - expired) / total) * 100) : 100;

  return { 
    total, 
    clients, 
    expiring, 
    inDay, 
    expiringDocuments,
    compliance,
    overdueSummary,
    autoDrafts
  };
}

import { cn } from "@/lib/utils";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) return null;

  const stats = await getDashboardStats(session.user.id);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  })();

  return (
    <PageContainer
      title="Dashboard"
      description={`${greeting}, ${session.user.name?.split(" ")[0]} · Hoje, ${formatDate(new Date())}`}
    >
      {/* Alert banner */}
      <AlertBanner count={stats.expiring ?? 0} />

      {/* v5.0 — KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Documentos Ativos"
          value={stats.total ?? 0}
          icon={FileText}
        />
        <KPICard
          label="Clientes Ativos"
          value={stats.clients ?? 0}
          icon={Users}
        />
        <KPICard
          label="Vencendo Breve"
          value={stats.expiring ?? 0}
          icon={Clock}
          variant={(stats.expiring ?? 0) > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Auto-Drafts Pendentes"
          value={stats.autoDrafts ?? 0}
          icon={Zap}
          variant={(stats.autoDrafts ?? 0) > 0 ? "success" : "default"}
        />
        <KPICard
          label="Taxa de Compliance"
          value={`${stats.inDay ?? 0}%`}
          icon={CheckCircle2}
          variant="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* v5.0 — Alertas de Compliance */}
        <div className="lg:col-span-2 rounded-2xl glass border border-border/10 p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-primary" />
                Atenção ao Compliance
              </h2>
              <p className="text-xs text-muted-foreground/60">Clientes com menor taxa de regularidade documental</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {stats.compliance.length > 0 ? (
              stats.compliance.map((c: any) => (
                <div key={c.client_id} className="group flex items-center justify-between p-4 rounded-xl hover:bg-neutral-500/5 border border-border/5 hover:border-primary/20 transition-all interactive">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-foreground/90 group-hover:text-primary transition-colors">{c.nome_razao_social}</p>
                    <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-tight">
                      Visto em: {c.last_upload ? formatDate(new Date(c.last_upload)) : 'Nunca'}
                    </p>
                  </div>
                  <div className="text-right space-y-2">
                    <p className={cn(
                      "text-sm font-black font-mono",
                      Number(c.compliance_pct) < 50 ? "text-destructive" : "text-primary shadow-primary/20"
                    )}>
                      {Number(c.compliance_pct)}%
                    </p>
                    <div className="w-32 h-1 bg-muted/30 rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-1000",
                          Number(c.compliance_pct) < 50 ? "bg-destructive" : "bg-primary neon-glow"
                        )}
                        style={{ width: `${Number(c.compliance_pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center opacity-40">
                <CheckCircle2 className="w-12 h-12 mb-3" />
                <p className="text-sm font-medium">Compliance 100%</p>
                <p className="text-xs">Nenhuma pendência crítica detectada.</p>
              </div>
            )}
          </div>
        </div>

        {/* v5.0 — Vencidos Críticos */}
        <div className="rounded-2xl glass border border-border/10 p-6 space-y-6 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-warning" />
              Prioridade Máxima
            </h2>
            <p className="text-xs text-muted-foreground/60">Documentos com vencimento crítico</p>
          </div>
          <div className="space-y-3">
            {stats.overdueSummary.length > 0 ? (
              stats.overdueSummary.map((s: any, idx: number) => (
                <div key={idx} className="flex flex-col gap-2 p-4 rounded-xl bg-warning/5 border border-warning/10 hover:border-warning/30 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-black text-warning uppercase tracking-tighter">{s.category_name}</span>
                    <span className="text-[10px] font-bold bg-warning/10 px-2 py-0.5 rounded-full text-warning border border-warning/20">
                      {String(s.days_overdue)}d atraso
                    </span>
                  </div>
                  <p className="text-sm font-bold truncate text-foreground/90">{s.nome_razao_social}</p>
                </div>
              ))
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center opacity-40">
                <AlertCircle className="w-12 h-12 mb-3" />
                <p className="text-sm font-medium">Tudo em dia</p>
                <p className="text-xs">Nenhum vencimento crítico pendente.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
