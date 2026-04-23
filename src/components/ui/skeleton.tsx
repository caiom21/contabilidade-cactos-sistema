import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-busy="true"
      aria-live="polite"
      className={cn("animate-pulse-subtle rounded-md bg-primary/5 border border-primary/5", className)}
      {...props}
    />
  )
}

export { Skeleton }
