"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  FileText,
  Users,
  UserCog,
  ClipboardList,
  Settings,
  ChevronLeft,
  Leaf,
  Calculator,
  Briefcase,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/ui.store";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/utils/formatters";

const navItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["ADMIN", "ACCOUNTANT", "AUXILIARY"],
  },
  {
    label: "Documentos",
    href: "/documentos",
    icon: FileText,
    roles: ["ADMIN", "ACCOUNTANT", "AUXILIARY"],
  },
  {
    label: "Clientes",
    href: "/clientes",
    icon: Users,
    roles: ["ADMIN", "ACCOUNTANT", "AUXILIARY"],
  },
  {
    label: "Cálculos",
    href: "/calculos",
    icon: Calculator,
    roles: ["ADMIN", "ACCOUNTANT"],
  },
  {
    label: "Carteiras",
    href: "/carteiras",
    icon: Briefcase,
    roles: ["ADMIN"],
  },
  {
    label: "Permissões",
    href: "/permissoes",
    icon: Shield,
    roles: ["ADMIN"],
  },
  {
    label: "Usuários",
    href: "/usuarios",
    icon: UserCog,
    roles: ["ADMIN"],
  },
  {
    label: "Auditoria",
    href: "/auditoria",
    icon: ClipboardList,
    roles: ["ADMIN"],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { sidebarCollapsed, sidebarMobileOpen, toggleSidebar, closeMobileSidebar } =
    useUIStore();

  const role = session?.user?.role ?? "AUXILIARY";
  const allowedNav = navItems.filter((n) => n.roles.includes(role));

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      <nav
        role="navigation"
        aria-label="Menu principal"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-300",
          "bg-card/70 backdrop-blur-xl border-r border-border/50",
          // Desktop
          "lg:translate-x-0",
          sidebarCollapsed ? "lg:w-16" : "lg:w-[280px]",
          // Mobile
          sidebarMobileOpen ? "translate-x-0 w-[280px]" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className={cn(
          "flex items-center gap-3 px-4 h-16 border-b border-border/50 shrink-0",
          sidebarCollapsed && "lg:justify-center lg:px-0"
        )}>
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-accent shadow-[0_0_15px_rgba(0,255,65,0.4)] shrink-0">
            <Leaf className="w-5 h-5 text-[#1A1A1A]" aria-hidden="true" />
          </div>
          {!sidebarCollapsed && (
            <span className="font-bold text-sm tracking-tight leading-tight text-foreground/90">
              Contabilidade<br />Cactos
            </span>
          )}
        </div>

        {/* Nav items */}
        <div className="flex-1 overflow-y-auto py-4 px-2 custom-scrollbar">
          <ul className="space-y-1.5" role="list">
            {allowedNav.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={closeMobileSidebar}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 interactive group",
                      isActive
                        ? "bg-accent/10 text-accent border border-accent/20 shadow-[inset_0_0_10px_rgba(0,255,65,0.05)]"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/5"
                    )}
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    <item.icon className={cn(
                      "w-5 h-5 shrink-0 transition-transform group-hover:scale-110",
                      isActive && "text-accent drop-shadow-[0_0_5px_rgba(0,255,65,0.5)]"
                    )} aria-hidden="true" />
                    {!sidebarCollapsed && (
                      <span className="flex-1">{item.label}</span>
                    )}
                    {isActive && !sidebarCollapsed && (
                      <div className="w-1 h-4 rounded-full bg-accent animate-pulse" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Footer: Config + Collapse + User */}
        <div className="border-t border-border/50 px-2 py-3 space-y-1.5 shrink-0">
          <Link
            href="/perfil"
            onClick={closeMobileSidebar}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent/5 transition-all interactive",
              sidebarCollapsed && "lg:justify-center"
            )}
            title={sidebarCollapsed ? "Configurações" : undefined}
          >
            <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span>Config.</span>}
          </Link>

          {/* Collapse toggle — desktop only */}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            className="hidden lg:flex w-full items-center gap-3 px-3 text-muted-foreground hover:text-foreground"
            aria-label={sidebarCollapsed ? "Expandir sidebar" : "Recolher sidebar"}
          >
            <ChevronLeft
              className={cn("w-5 h-5 transition-transform shrink-0", sidebarCollapsed && "rotate-180")}
              aria-hidden="true"
            />
            {!sidebarCollapsed && <span className="text-sm">Recolher</span>}
          </Button>

          {/* User info */}
          {session?.user && (
            <div className={cn(
              "flex items-center gap-3 px-3 py-2 mt-1",
              sidebarCollapsed && "lg:justify-center"
            )}>
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 text-accent text-xs font-bold shrink-0">
                {getInitials(session.user.name ?? "")}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{session.user.name}</p>
                  <p className="text-xs text-muted-foreground truncate capitalize">
                    {role === "ADMIN" ? "Admin" : role === "ACCOUNTANT" ? "Contador" : "Auxiliar"}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>
    </>
  );
}
