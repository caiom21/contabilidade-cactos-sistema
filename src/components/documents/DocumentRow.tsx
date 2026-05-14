"use client";

import { memo } from "react";
import Link from "next/link";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Eye, Download, Trash2, Zap, ShieldCheck, 
  Calculator, AlertTriangle, FileText, RefreshCw 
} from "lucide-react";
import { formatDate, formatFileSize } from "@/lib/utils/formatters";
import { formatMoney } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./StatusBadge";

interface DocumentRowProps {
  doc: any;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onDelete?: (id: string) => void;
  onProcess?: (id: string) => void;
}

export const DocumentRow = memo(({ 
  doc, 
  selected, 
  onToggleSelect, 
  onDelete,
  onProcess
}: DocumentRowProps) => {
  const divergence = doc.divergenceValue ?? 0n;
  const hasDivergence = divergence !== 0n;
  const isUnderpaid = divergence > 0n;
  const isAudited = !!doc.auditedAt;

  return (
    <TableRow 
      className={cn(
        "border-border/40 hover:bg-white/5 transition-all duration-300 group relative",
        selected && "bg-accent/5 border-l-4 border-accent"
      )}
      onClick={() => onToggleSelect(doc.id)}
    >
      <TableCell className="w-10 pl-6" onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={selected}
          onCheckedChange={() => onToggleSelect(doc.id)}
          className="border-white/20 data-[state=checked]:bg-accent data-[state=checked]:border-accent"
        />
      </TableCell>
      
      <TableCell className="py-4">
        <div className="flex items-center gap-3 min-w-0 max-w-[220px]">
          <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-lg">
            <FileText className="w-4 h-4 text-muted-foreground/70 group-hover:text-accent transition-colors" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold text-sm tracking-tight truncate text-foreground group-hover:text-accent transition-colors">
              {doc.fileName}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black font-mono text-muted-foreground/40 uppercase tracking-widest">
                {formatFileSize(doc.fileSize)}
              </span>
              {doc.archived && (
                <Badge variant="outline" className="text-[8px] font-black tracking-widest h-3.5 px-1 bg-white/5 border-white/10 text-muted-foreground/50">
                  ARQ
                </Badge>
              )}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell>
        <div className="min-w-0 max-w-[180px] space-y-0.5">
          <p className="font-bold text-xs truncate">{doc.client?.nomeRazaoSocial}</p>
          <p className="text-[10px] font-black font-mono text-muted-foreground/40 tracking-tighter uppercase">
            {doc.client?.cnpj}
          </p>
        </div>
      </TableCell>

      <TableCell>
        {doc.category ? (
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-tight">{doc.category.name}</span>
            <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 font-mono">
              {doc.category.code}
            </span>
          </div>
        ) : (
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/20 italic">Sem categoria</span>
        )}
      </TableCell>

      <TableCell className="text-center">
        <div className="flex flex-col items-center">
          <span className={cn(
            "text-[11px] font-black font-mono tracking-tighter",
            doc.dueDate && new Date(doc.dueDate) < new Date() ? "text-red-500" : "text-muted-foreground/80"
          )}>
            {formatDate(doc.dueDate)}
          </span>
          <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground/30">Vencimento</span>
        </div>
      </TableCell>

      <TableCell>
        <div className="min-w-[130px]">
          {doc.auditStatus === 'awaiting_full_xml' ? (
            <div className="flex items-center gap-2 text-orange-500 px-3 py-1.5 rounded-xl bg-orange-500/5 border border-orange-500/20">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span className="text-[9px] uppercase font-black tracking-[0.12em]">Aguardando XML</span>
            </div>
          ) : doc.auditStatus === 'processando' ? (
            <div className="flex items-center gap-2 text-accent px-3 py-1.5 rounded-xl bg-accent/5 border border-accent/20">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span className="text-[9px] uppercase font-black tracking-[0.12em]">Processando...</span>
            </div>
          ) : !isAudited ? (
            <div className="flex items-center gap-2 text-muted-foreground/30 px-3 py-1.5 rounded-xl bg-white/5 border border-white/5">
              <Calculator className="w-3.5 h-3.5" />
              <span className="text-[9px] uppercase font-black tracking-[0.12em]">Pendente</span>
            </div>
          ) : (
            <div className={cn(
              "flex flex-col gap-0.5 px-3 py-1.5 rounded-xl border transition-all",
              !hasDivergence 
                ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-500" 
                : isUnderpaid 
                  ? "bg-red-500/5 border-red-500/20 text-red-500" 
                  : "bg-blue-500/5 border-blue-500/20 text-blue-500"
            )}>
              <div className="flex items-center gap-1.5">
                {!hasDivergence ? (
                  <ShieldCheck className="w-3 h-3" />
                ) : isUnderpaid ? (
                  <AlertTriangle className="w-3 h-3" />
                ) : (
                  <Zap className="w-3 h-3 fill-current" />
                )}
                <span className="text-[11px] font-black font-mono tracking-tighter">
                  {!hasDivergence ? "R$ 0,00" : (isUnderpaid ? "+" : "") + formatMoney(divergence)}
                </span>
              </div>
              <span className="text-[8px] font-black uppercase tracking-[0.15em] opacity-70">
                {!hasDivergence ? "Conforme" : isUnderpaid ? "Divergência" : "Oportunidade"}
              </span>
            </div>
          )}
        </div>
      </TableCell>

      <TableCell className="text-center">
        <StatusBadge status={doc.status} />
      </TableCell>

      <TableCell className="text-right pr-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            render={<Link href={`/documentos/${doc.id}`} />}
            className="h-8 w-8 rounded-full hover:bg-accent/15 hover:text-accent transition-all"
          >
            <Eye className="w-4 h-4" />
          </Button>
          
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full hover:bg-accent/15 hover:text-accent transition-all"
          >
            <Download className="w-4 h-4" />
          </Button>

          {onProcess && doc.status === "SCANNING" && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onProcess(doc.id)}
              className="h-8 w-8 rounded-full bg-accent/10 text-accent hover:bg-accent hover:text-accent-foreground animate-pulse"
            >
              <ShieldCheck className="w-4 h-4" />
            </Button>
          )}

          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(doc.id)}
              className="h-8 w-8 rounded-full hover:bg-red-500/10 hover:text-red-500"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
});

DocumentRow.displayName = "DocumentRow";
