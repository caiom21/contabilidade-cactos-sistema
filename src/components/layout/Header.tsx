"use client";

import { Bell, Menu, Moon, Sun, Settings } from "lucide-react";
import { useTheme } from "next-themes";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUIStore } from "@/store/ui.store";
import { getInitials } from "@/lib/utils/formatters";
import Link from "next/link";

export function Header() {
  const { setTheme, theme, resolvedTheme } = useTheme();
  const { data: session } = useSession();
  const { openMobileSidebar } = useUIStore();

  return (
    <header
      className="fixed top-0 right-0 left-0 z-30 h-16 flex items-center gap-4 px-4 border-b border-border bg-background/80 backdrop-blur-sm"
      role="banner"
    >
      {/* Mobile hamburger */}
      <Button
        variant="ghost"
        size="icon"
        onClick={openMobileSidebar}
        className="lg:hidden"
        aria-label="Abrir menu"
        id="mobile-menu-btn"
      >
        <Menu className="w-5 h-5" aria-hidden="true" />
      </Button>

      {/* Global search placeholder */}
      <div className="flex-1 max-w-md hidden sm:block">
        <div
          role="search"
          className="flex items-center gap-2 h-9 px-3 rounded-lg border border-border bg-surface text-muted-foreground text-sm cursor-text select-none"
          aria-label="Busca global"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" strokeWidth="2" />
            <path d="m21 21-4.35-4.35" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span>Busca global...</span>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {/* Alerts */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Alertas de vencimento"
          id="alerts-btn"
          render={<Link href="/dashboard" />}
        >
          <Bell className="w-5 h-5" aria-hidden="true" />
        </Button>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          aria-label={resolvedTheme === "dark" ? "Modo claro" : "Modo escuro"}
          id="theme-toggle-btn"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" aria-hidden="true" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" aria-hidden="true" />
        </Button>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button
              variant="ghost"
              className="h-8 w-8 rounded-full p-0"
              aria-label="Menu do usuário"
              id="user-menu-btn"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 text-accent text-xs font-bold">
                {getInitials(session?.user?.name ?? "U")}
              </div>
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>
              <p className="text-sm font-medium">{session?.user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{session?.user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Link href="/perfil" className="flex items-center w-full cursor-pointer">
                <Settings className="w-4 h-4 mr-2" aria-hidden="true" /> Meu Perfil
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
