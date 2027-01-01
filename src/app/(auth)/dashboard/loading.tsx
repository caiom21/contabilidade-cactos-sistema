import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border/50 bg-card p-5 shadow-sm">
      <div className="space-y-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 rounded-xl border border-border/40 p-4"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-12 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardLoading() {
  return (
    <PageContainer
      title="Dashboard"
      description="Carregando seus indicadores..."
    >
      <Skeleton className="h-16 w-full rounded-xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="space-y-5 rounded-2xl border border-border/50 bg-card p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-10 rounded-xl" />
            </div>
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <PanelSkeleton rows={5} />
        <PanelSkeleton rows={4} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <PanelSkeleton rows={4} />
        <PanelSkeleton rows={3} />
      </div>
    </PageContainer>
  );
}
