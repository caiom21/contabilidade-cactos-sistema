"use client";

import * as React from "react";
import { Bell, Menu, Moon, Sun, Settings } from "lucide-react";
import { useTheme } from "next-themes";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUIStore } from "@/store/ui.store";
import { getInitials } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function Header() {
  const { setTheme, resolvedTheme } = useTheme();
  const { data: session } = useSession();
  const { openMobileSidebar, setSearchModalOpen, sidebarCollapsed } = useUIStore();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);

    // Global hotkey for search
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setSearchModalOpen]);

  // Avoid hydration mismatch
  const themeLabel = mounted
    ? (resolvedTheme === "dark" ? "Modo claro" : "Modo escuro")
    : "Alternar tema";

  return (
    <header
      className={cn(
        "fixed top-0 right-0 z-30 h-16 flex items-center gap-4 px-4 border-b border-border/10 glass shadow-sm transition-all duration-300 ease-in-out",
        "left-0",
        sidebarCollapsed ? "lg:left-20" : "lg:left-[280px]"
      )}
      role="banner"
    >
      {/* Mobile hamburger */}
      <Button
        variant="ghost"
        size="icon"
        onClick={openMobileSidebar}
        className="lg:hidden hover:bg-neutral-500/5 interactive"
        aria-label="Abrir menu"
        id="mobile-menu-btn"
      >
        <Menu className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
      </Button>

      {/* Global search trigger */}
      <div className="flex-1 max-w-sm hidden md:block ml-8">
        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="group flex items-center gap-3 w-full h-10 px-3 rounded-xl border border-border/10 bg-neutral-500/5 text-muted-foreground text-sm transition-all hover:border-primary/50 hover:bg-primary/5 interactive"
          aria-label="Abrir busca (Cmd+K)"
        >
          <svg className="w-4 h-4 shrink-0 transition-colors group-hover:text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" strokeWidth="2" />
            <path d="m21 21-4.35-4.35" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="flex-1 text-left">Busca global...</span>
          <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded border border-border/20 bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100">
            <span className="text-xs">⌘</span>K
          </kbd>
        </button>
      </div>

      <div className="ml-auto flex items-center gap-1.5 pr-1">
        {/* Alerts */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Alertas e Notificações"
          id="alerts-btn"
          className="hover:bg-neutral-500/5 relative group"
          render={
            <Link href="/dashboard">
              <Bell className="w-5 h-5 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary neon-glow ring-2 ring-background ring-offset-0" />
            </Link>
          }
        />

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          aria-label={themeLabel}
          id="theme-toggle-btn"
          className="hover:bg-neutral-500/5"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Sun className={cn("h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0", !mounted && "opacity-0")} aria-hidden="true" />
          <Moon className={cn("absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100", !mounted && "opacity-0")} aria-hidden="true" />
        </Button>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button
              variant="ghost"
              className="h-10 px-2 rounded-xl hover:bg-neutral-500/5 transition-all interactive border border-transparent hover:border-border/10"
              aria-label="Menu do usuário"
              id="user-menu-btn"
            >
              <div className="flex items-center gap-2">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/20 text-primary text-xs font-bold border border-primary/20">
                  {getInitials(session?.user?.name ?? "U")}
                </div>
                <div className="hidden sm:flex flex-col items-start leading-tight min-w-0 max-w-[100px]">
                  <span className="text-xs font-semibold text-foreground truncate w-full block">
                    {session?.user?.name?.split(' ')[0]}
                  </span>
                </div>
              </div>
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-56 glass border-border/10 mt-1 animate-in slide-in-from-top-1">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-semibold">{session?.user?.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{session?.user?.email}</p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="bg-border/10" />
            <DropdownMenuItem render={
              <Link href="/perfil" className="flex items-center w-full cursor-pointer py-2">
                <Settings className="w-4 h-4 mr-2" aria-hidden="true" />
                <span>Configurações da Conta</span>
              </Link>
            } />
            <DropdownMenuSeparator className="bg-border/10" />
            <DropdownMenuItem
              className="text-destructive focus:bg-destructive/10 cursor-pointer py-2"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <span>Encerrar Sessão</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
