"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Column<T> {
  header: React.ReactNode;
  accessorKey: keyof T | string;
  cell?: (item: T) => React.ReactNode;
  className?: string;
}

interface AdaptiveTableProps<T> {
  data: T[];
  columns: Column<T>[];
  onRowClick?: (item: T) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
  getRowClassName?: (item: T) => string;
}

export function AdaptiveTable<T extends { id: string | number }>({
  data,
  columns,
  onRowClick,
  isLoading,
  emptyMessage = "Nenhum resultado encontrado.",
  className,
  getRowClassName,
}: AdaptiveTableProps<T>) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 w-full rounded-xl bg-muted/20 animate-pulse" />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground border-2 border-dashed border-border/5 rounded-2xl bg-muted/5">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {/* Desktop View */}
      <div className="hidden lg:block">
        <div className="rounded-2xl border border-border/10 glass overflow-hidden shadow-sm">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="hover:bg-transparent">
                {columns.map((column, idx) => (
                  <TableHead key={idx} className={cn("text-xs uppercase tracking-wider font-bold h-12", column.className)}>
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((item) => (
                <TableRow
                  key={item.id}
                  className={cn(
                    "cursor-pointer transition-colors duration-200 hover:bg-neutral-500/5",
                    onRowClick && "active:bg-neutral-500/10",
                    getRowClassName?.(item)
                  )}
                  onClick={() => onRowClick?.(item)}
                >
                  {columns.map((column, idx) => (
                    <TableCell key={idx} className={column.className}>
                      {column.cell
                        ? column.cell(item)
                        : (item[column.accessorKey as keyof T] as React.ReactNode)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Mobile View - Cards */}
      <div className="lg:hidden space-y-4 pb-12">
        {data.map((item) => (
          <div
            key={item.id}
            onClick={() => onRowClick?.(item)}
            className="p-4 rounded-2xl border border-border/10 glass shadow-sm active:scale-[0.98] transition-transform"
          >
            <div className="space-y-4">
              {columns.map((column, idx) => (
                <div key={idx} className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
                    {column.header}
                  </span>
                  <div className="text-sm font-medium text-foreground">
                    {column.cell
                      ? column.cell(item)
                      : (item[column.accessorKey as keyof T] as React.ReactNode)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
