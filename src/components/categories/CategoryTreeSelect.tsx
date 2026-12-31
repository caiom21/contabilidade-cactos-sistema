"use client";

import { useState, useMemo } from "react";
import { ChevronRight, Folder, FolderOpen, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

interface Category {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  requiredMetadata: unknown;
  children: Category[];
}

interface CategoryTreeSelectProps {
  value?: string;
  onChange: (categoryId: string, category: Category) => void;
  className?: string;
  ariaLabel?: string;
}

function CategoryNode({
  category,
  selectedId,
  onSelect,
  depth = 0,
}: {
  category: Category;
  selectedId?: string;
  onSelect: (c: Category) => void;
  depth?: number;
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const hasChildren = category.children && category.children.length > 0;
  const isSelected = selectedId === category.id;
  const isLeaf = !hasChildren;

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (hasChildren) setExpanded(!expanded);
          if (isLeaf) onSelect(category);
        }}
        className={cn(
          "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-200 interactive",
          "hover:bg-accent/5 hover:text-accent",
          isSelected && "bg-accent/10 text-accent border border-accent/20 neon-border",
          !isSelected && "text-foreground/80"
        )}
        style={{ paddingLeft: `${depth * 20 + 12}px` }}
      >
        {hasChildren && (
          <ChevronRight
            className={cn(
              "w-4 h-4 shrink-0 transition-transform duration-200",
              expanded && "rotate-90"
            )}
            aria-hidden="true"
          />
        )}
        {hasChildren ? (
          expanded ? (
            <FolderOpen className="w-4 h-4 shrink-0 text-accent/70" aria-hidden="true" />
          ) : (
            <Folder className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          )
        ) : (
          <FileText className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="flex-1 text-left truncate">{category.name}</span>
        <span className="text-xs text-muted-foreground font-mono shrink-0">{category.code}</span>
      </button>
      {expanded && hasChildren && (
        <div className="animate-in slide-in-from-top-1 duration-200">
          {category.children.map((child) => (
            <CategoryNode
              key={child.id}
              category={child}
              selectedId={selectedId}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CategoryTreeSelect({
  value,
  onChange,
  className,
  ariaLabel = "Selecionar categoria",
}: CategoryTreeSelectProps) {
  const [open, setOpen] = useState(false);

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["categories-tree"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("Falha ao carregar categorias");
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
  });

  const selectedCategory = useMemo(() => {
    if (!value || !Array.isArray(categories)) return null;
    const findById = (cats: Category[]): Category | null => {
      for (const cat of cats) {
        if (cat.id === value) return cat;
        const found = findById(cat.children || []);
        if (found) return found;
      }
      return null;
    };
    return findById(categories);
  }, [value, categories]);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={cn(
          "w-full flex items-center justify-between gap-2 h-10 px-3 rounded-lg border text-sm transition-all duration-200",
          "bg-background hover:border-accent/50",
          open ? "border-accent ring-2 ring-accent/20" : "border-border",
          !value && "text-muted-foreground"
        )}
      >
        <span className="truncate">
          {selectedCategory
            ? `${selectedCategory.code} — ${selectedCategory.name}`
            : "Selecionar categoria..."}
        </span>
        <ChevronRight
          className={cn(
            "w-4 h-4 shrink-0 transition-transform duration-200",
            open && "rotate-90"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-[320px] overflow-y-auto rounded-xl border border-border bg-popover shadow-lg glass custom-scrollbar animate-in fade-in slide-in-from-top-2 duration-200">
          {isLoading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Carregando categorias...
            </div>
          ) : Array.isArray(categories) && categories.length > 0 ? (
            <div className="py-1">
              {categories.map((cat) => (
                <CategoryNode
                  key={cat.id}
                  category={cat}
                  selectedId={value}
                  onSelect={(c) => {
                    onChange(c.id, c);
                    setOpen(false);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Nenhuma categoria encontrada
            </div>
          )}
        </div>
      )}
    </div>
  );
}
