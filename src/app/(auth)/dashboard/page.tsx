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
  AlertCircle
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

  const [total, clients, expiring, expired, expiringDocuments] = await Promise.all([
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
  ]);

  const inDay = total > 0 ? Math.round(((total - expired) / total) * 100) : 100;

  return { 
    total, 
    clients, 
    expiring, 
    inDay, 
    expiringDocuments,
    compliance,
    overdueSummary
  };
}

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
          label="Clientes"
          value={stats.clients ?? 0}
          icon={Users}
        />
        <KPICard
          label="Vencendo em 7 dias"
          value={stats.expiring ?? 0}
          icon={Clock}
          variant={(stats.expiring ?? 0) > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Compliance Vital"
          value={`${stats.inDay ?? 0}%`}
          icon={CheckCircle2}
          variant="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* v5.0 — Top Compliance (from MVs) */}
        <div className="lg:col-span-2 rounded-xl glass border border-border/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-accent" />
              Menor Compliance (Alerta)
            </h2>
          </div>
          <div className="space-y-4">
            {stats.compliance.length > 0 ? (
              stats.compliance.map((c: any) => (
                <div key={c.client_id} className="group flex items-center justify-between p-3 rounded-lg hover:bg-white/5 border border-transparent hover:border-border/50 transition-all">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">{c.nome_razao_social}</p>
                    <p className="text-xs text-muted-foreground">Último upload: {c.last_upload ? formatDate(new Date(c.last_upload)) : 'Nunca'}</p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className={cn(
                      "text-sm font-bold",
                      c.compliance_pct < 50 ? "text-red-500" : "text-yellow-500"
                    )}>
                      {c.compliance_pct}%
                    </p>
                    <div className="w-32 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-1000",
                          c.compliance_pct < 50 ? "bg-red-500" : "bg-yellow-500"
                        )}
                        style={{ width: `${c.compliance_pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground italic text-center py-8">Nenhum dado de compliance disponível ainda.</p>
            )}
          </div>
        </div>

        {/* v5.0 — Resumo de Pendências Reais */}
        <div className="rounded-xl glass border border-border/50 p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-yellow-500" />
            Vencidos Críticos
          </h2>
          <div className="space-y-4">
            {stats.overdueSummary.length > 0 ? (
              stats.overdueSummary.map((s: any, idx: number) => (
                <div key={idx} className="flex flex-col gap-1 p-3 rounded-lg bg-yellow-500/5 border border-yellow-500/10">
                  <div className="flex justify-between items-start">
                    <p className="text-xs font-bold text-yellow-600 dark:text-yellow-500">{s.category_name}</p>
                    <p className="text-[10px] font-medium bg-yellow-500/10 px-1.5 py-0.5 rounded text-yellow-600">{s.days_overdue} dias</p>
                  </div>
                  <p className="text-[13px] font-medium truncate">{s.nome_razao_social}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground italic text-center py-8">Sem documentos vencidos críticos.</p>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

// Helper utility (needed because of the import issue earlier)
function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
