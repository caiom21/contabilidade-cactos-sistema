"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useUIStore } from "@/store/ui.store";
import { useSearchStore } from "@/store/search.store";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { 
  PlusCircle, 
  UploadCloud, 
  UserPlus, 
  PieChart, 
  ArrowRight, 
  FileText, 
  Users, 
  Briefcase,
  History,
  Command as CommandIcon,
  Search,
  Loader2
} from "lucide-react";

export function SearchModal() {
  const router = useRouter();
  const { searchModalOpen, setSearchModalOpen } = useUIStore();
  const { query, setQuery, history, addHistory, results, setResults, isSearching, setIsSearching } = useSearchStore();
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, 300);

  const QUICK_ACTIONS = [
    { id: "new-client", title: "Novo Cliente", icon: UserPlus, href: "/clientes/novo", category: "Ação" },
    { id: "upload", title: "Subir Documentos", icon: UploadCloud, href: "/documentos/upload", category: "Ação" },
    { id: "new-calc", title: "Novo Cálculo", icon: PieChart, href: "/calculos/novo", category: "Ação" },
  ];

  // Focus input on open
  React.useEffect(() => {
    if (searchModalOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      setSelectedIndex(0);
    }
  }, [searchModalOpen]);

  const handleSelect = (item: any) => {
    addHistory(item.title);
    setSearchModalOpen(false);
    setQuery("");
    router.push(item.href);
  };

  React.useEffect(() => {
    async function search() {
      if (debouncedQuery.length < 2) {
        setResults([]);
        return;
      }

      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${debouncedQuery}`);
        const data = await res.json();
        setResults(data.results || []);
      } catch (error) {
        toast.error("Erro na busca");
      } finally {
        setIsSearching(false);
      }
    }
    search();
  }, [debouncedQuery]);

  const allResults = query === "" ? QUICK_ACTIONS : results;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      setSelectedIndex((prev) => Math.min(prev + 1, allResults.length - 1));
    } else if (e.key === "ArrowUp") {
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      if (allResults[selectedIndex]) {
        handleSelect(allResults[selectedIndex]);
      }
    }
  };

  return (
    <Dialog open={searchModalOpen} onOpenChange={setSearchModalOpen}>
      <DialogContent className="sm:max-w-[600px] p-0 gap-0 border-none glass overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="relative flex items-center border-b border-border/10 px-4">
          <Search className="w-5 h-5 text-muted-foreground mr-3" />
          <input
            ref={inputRef}
            className="flex-1 h-14 bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground text-base focus:ring-0"
            placeholder="O que você está procurando? (Documentos, clientes, ações...)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="hidden sm:inline-flex h-6 items-center gap-1 rounded border border-border/20 bg-muted/50 px-2 font-mono text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2 custom-scrollbar">
          {query === "" && (
            <div className="px-2 py-3">
              <h3 className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-2 flex items-center gap-2">
                <CommandIcon className="w-3 h-3" /> Ações Rápidas
              </h3>
              <div className="space-y-1">
                {QUICK_ACTIONS.map((action, idx) => (
                  <button
                    key={action.id}
                    onClick={() => handleSelect(action)}
                    className={cn(
                      "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-colors",
                      idx === selectedIndex && query === ""
                        ? "bg-primary/10 text-primary" 
                        : "text-muted-foreground hover:bg-neutral-500/5 hover:text-foreground"
                    )}
                  >
                    <action.icon className="w-4 h-4" />
                    <span>{action.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isSearching && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-accent" />
            </div>
          )}

          {query !== "" && results.length > 0 && !isSearching ? (
            <div className="space-y-4 p-2">
              <div className="space-y-1">
                {results.map((result, idx) => (
                  <button
                    key={`${result.type}-${result.id}`}
                    onClick={() => handleSelect(result)}
                    className={cn(
                      "flex items-center gap-4 w-full px-4 py-3 rounded-xl text-sm transition-all interactive",
                      idx === selectedIndex 
                        ? "bg-primary/10 text-primary border border-primary/20" 
                        : "text-muted-foreground hover:text-foreground hover:bg-neutral-500/5"
                    )}
                  >
                    <div className={cn(
                      "flex items-center justify-center w-8 h-8 rounded-lg bg-background shadow-sm border border-border/10",
                      idx === selectedIndex && "border-primary/30"
                    )}>
                      {result.type === 'client' && <Users className="w-4 h-4" />}
                      {result.type === 'document' && <FileText className="w-4 h-4" />}
                      {result.type === 'portfolio' && <Briefcase className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 text-left">
                      <p className="font-semibold text-foreground">{result.title}</p>
                      <p className="text-[11px] opacity-70">{result.subtitle}</p>
                    </div>
                    {idx === selectedIndex && (
                      <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded bg-primary/20 text-primary px-1.5 font-mono text-[10px] font-bold">
                        ENTER
                      </kbd>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : query !== "" && !isSearching && (
            <div className="py-12 flex flex-col items-center justify-center text-center opacity-50">
              <div className="w-12 h-12 rounded-full bg-neutral-500/10 flex items-center justify-center mb-4">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium">Nenhum resultado encontrado para &quot;{query}&quot;</p>
              <p className="text-xs mt-1">Tente buscar por termos mais genéricos.</p>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-border/10 flex items-center justify-between text-[11px] text-muted-foreground bg-muted/20">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border/20 bg-muted px-1">↑↓</kbd> Navegar
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border/20 bg-muted px-1">⏎</kbd> Selecionar
            </span>
          </div>
          <div className="flex items-center gap-1">
            <CommandIcon className="w-3 h-3" />
            <span>SearchEngine v1.0</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
