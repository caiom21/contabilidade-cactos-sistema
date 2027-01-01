"use client";

import { useState } from "react";
import { Briefcase, ChevronRight, FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PortfolioEditDialog } from "./PortfolioEditDialog";

interface Portfolio {
  id: string;
  name: string;
  description: string | null;
  owner: { name: string };
  _count: { clients: number; members: number };
}

interface SectorPortfolioManagerProps {
  sector: {
    id: string;
    portfolios?: Portfolio[] | null;
  };
  onUpdate: () => void;
}

export function SectorPortfolioManager({
  sector,
  onUpdate,
}: SectorPortfolioManagerProps) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(
    null
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-accent" />
          Carteiras do Setor
        </h3>
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-accent text-accent-foreground hover:bg-accent/80 gap-2"
        >
          <FolderPlus className="w-4 h-4" /> Nova Carteira
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sector.portfolios?.map((portfolio: Portfolio) => (
          <div
            key={portfolio.id}
            role="button"
            tabIndex={0}
            aria-label={`Editar carteira ${portfolio.name}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setEditingPortfolio(portfolio);
              }
            }}
            className={cn(
              "group relative w-full rounded-2xl border border-border/50 p-6 text-left transition-all duration-300 glass-card",
              "hover:border-accent/40 hover:shadow-[0_0_20px_rgba(0,255,65,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            )}
            onClick={() => setEditingPortfolio(portfolio)}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-accent" />
              </div>
              <Badge
                variant="outline"
                className="text-[10px] bg-muted/50 border-accent/20 text-accent/80"
              >
                {portfolio._count.clients} Clientes
              </Badge>
            </div>

            <h4 className="text-md font-bold mb-1 group-hover:text-accent transition-colors">
              {portfolio.name}
            </h4>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-4 h-8">
              {portfolio.description || "Sem descrição."}
            </p>

            <div className="flex items-center justify-between pt-4 border-t border-border/50 text-[10px]">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center font-bold">
                  {portfolio.owner?.name?.charAt(0) || "U"}
                </div>
                <span className="text-muted-foreground truncate max-w-[100px]">
                  Resp: {portfolio.owner?.name}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-accent/50 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        ))}

        {(!sector.portfolios || sector.portfolios.length === 0) && (
          <div className="col-span-full py-12 text-center border-2 border-dashed border-border/30 rounded-xl">
            <Briefcase className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground text-sm">
              Nenhuma carteira vinculada a este setor.
            </p>
          </div>
        )}
      </div>

      <PortfolioEditDialog
        isOpen={isCreateModalOpen || !!editingPortfolio}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingPortfolio(null);
        }}
        portfolio={editingPortfolio}
        sectorId={sector.id}
        onSuccess={onUpdate}
      />
    </div>
  );
}
