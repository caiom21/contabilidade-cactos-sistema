import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Users, Clock, CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/utils/formatters";

export default function DashboardLoading() {
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  })();

  return (
    <PageContainer
      title="Dashboard"
      description={`${greeting}, carregando... · Hoje, ${formatDate(new Date())}`}
    >
      {/* Alert banner skeleton */}
      <Skeleton className="w-full h-16 rounded-xl" />

      {/* KPI Grid Skeletons */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Mocking the KPICard layout */}
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-4" />
            </div>
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Compliance Skeleton */}
        <div className="lg:col-span-2 rounded-xl glass border border-border/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Skeleton className="w-4 h-4 rounded-full" />
              <Skeleton className="h-4 w-48" />
            </h2>
          </div>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-transparent">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[150px]" />
                  <Skeleton className="h-3 w-[100px]" />
                </div>
                <div className="text-right space-y-2 flex flex-col items-end">
                  <Skeleton className="h-4 w-8" />
                  <Skeleton className="w-32 h-1.5 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Resumo de Pendências Reais Skeleton */}
        <div className="rounded-xl glass border border-border/50 p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Skeleton className="w-4 h-4 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </h2>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-2 p-3 rounded-lg border border-transparent">
                <div className="flex justify-between items-start">
                  <Skeleton className="h-4 w-[100px]" />
                  <Skeleton className="h-4 w-12 rounded" />
                </div>
                <Skeleton className="h-3 w-[140px]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
