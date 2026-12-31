import { cn } from "@/lib/utils";

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageContainer({
  children,
  className,
  title,
  description,
  actions,
}: PageContainerProps) {
  return (
    <div 
      id="main-content"
      tabIndex={-1}
      className={cn(
        "flex w-full min-w-0 max-w-full flex-col gap-5 p-4 animate-in fade-in slide-in-from-bottom-2 duration-700 outline-none sm:gap-6 sm:p-6",
        className
      )}
    >
      {(title || actions) && (
        <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
          <div className="min-w-0 space-y-1">
            {title && (
              <h1 className="break-words text-2xl font-bold tracking-tight text-foreground glow-sm sm:text-3xl">
                {title}
              </h1>
            )}
            {description && (
              <p className="mt-1 break-words text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
