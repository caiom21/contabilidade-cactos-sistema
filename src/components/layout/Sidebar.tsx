"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  UserCog,
  ClipboardList,
  Settings,
  ChevronLeft,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CactusIcon } from "@/components/shared/CactusIcon";
import { useUIStore } from "@/store/ui.store";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/utils/formatters";
import { useSession } from "next-auth/react";
import { usePermissions } from "@/hooks/usePermissions";
import { Role } from "@prisma/client";
import { canAccessPage } from "@/lib/permissions/page-access";

const navItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: [Role.MASTER, Role.ADMIN, Role.GERENTE, Role.COORDENADOR, Role.USUARIO_COMUM, Role.ATENDE],
  },
  {
    label: "Documentos",
    href: "/documentos",
    icon: FileText,
    roles: [Role.MASTER, Role.ADMIN, Role.GERENTE, Role.COORDENADOR, Role.USUARIO_COMUM],
  },
  {
    label: "Clientes",
    href: "/clientes",
    icon: Users,
    roles: [Role.MASTER, Role.ADMIN, Role.GERENTE, Role.COORDENADOR, Role.USUARIO_COMUM],
  },
  {
    label: "Demandas",
    href: "/demandas",
    icon: ClipboardList,
    roles: [Role.MASTER, Role.ADMIN, Role.GERENTE, Role.COORDENADOR, Role.USUARIO_COMUM, Role.ATENDE],
  },
  {
    label: "Setores",
    href: "/setores",
    icon: Layers,
    roles: [Role.MASTER, Role.ADMIN],
  },
  {
    label: "Usuários",
    href: "/usuarios",
    icon: UserCog,
    roles: [Role.MASTER, Role.ADMIN, Role.GERENTE],
  },
];

const ROLE_LABELS: Record<string, string> = {
  MASTER: "Master",
  ADMIN: "Administrador",
  GERENTE: "Gerente",
  COORDENADOR: "Coordenador",
  USUARIO_COMUM: "Usuário",
  ATENDE: "Atendente",
};

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { sidebarCollapsed, sidebarMobileOpen, toggleSidebar, closeMobileSidebar } =
    useUIStore();
  const p = usePermissions();

  const allowedNav = navItems.filter(
    (item) =>
      item.roles.includes(p.role) && canAccessPage(p.role, item.href)
  );

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden animate-in fade-in duration-300"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navegação lateral"
        aria-expanded={!sidebarCollapsed}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]",
          "glass border-r border-border/10",
          // Desktop
          "lg:translate-x-0",
          sidebarCollapsed ? "lg:w-20" : "lg:w-[280px]",
          // Mobile
          sidebarMobileOpen ? "translate-x-0 w-[280px]" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <nav role="navigation" aria-label="Menu principal" className="flex flex-col h-full">
          {/* Logo */}
          <div className={cn(
            "flex items-center gap-3 px-4 h-16 border-b border-border/10 shrink-0",
            sidebarCollapsed && "lg:justify-center lg:px-0"
          )}>
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary neon-glow shrink-0 transition-transform hover:rotate-6">
              <CactusIcon className="w-5 h-5 text-primary-foreground" aria-hidden="true" />
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col">
                <span className="font-bold text-accent text-sm tracking-tight leading-none">
                  Renova
                </span>
                <span className="font-bold text-foreground text-sm tracking-tight">
                  Contabilidade
                </span>
              </div>
            )}
          </div>

          {/* Nav items */}
          <div className={cn(
            "flex-1 overflow-y-auto py-6 custom-scrollbar",
            sidebarCollapsed ? "px-2" : "px-3"
          )}>
            <ul className="space-y-2" role="list">
              {allowedNav.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <li key={item.href} role="listitem">
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={closeMobileSidebar}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 interactive group",
                        "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                        sidebarCollapsed && "lg:justify-center lg:px-0",
                        isActive
                          ? "bg-primary/10 text-primary border border-primary/20 shadow-[inset_0_0_15px_rgba(var(--primary-rgb),0.05)]"
                          : "text-muted-foreground hover:text-foreground hover:bg-neutral-500/5"
                      )}
                      title={sidebarCollapsed ? item.label : undefined}
                    >
                      <item.icon className={cn(
                        "w-5 h-5 shrink-0 transition-transform group-hover:scale-110 group-active:scale-95",
                        isActive && "text-primary drop-shadow-[0_0_8px_rgba(0,255,65,0.5)]"
                      )} aria-hidden="true" />
                      {!sidebarCollapsed && (
                        <span className="flex-1 truncate">{item.label}</span>
                      )}
                      {isActive && !sidebarCollapsed && (
                        <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(0,255,65,0.8)]" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Footer */}
          <div className="mt-auto border-t border-border/10 p-3 space-y-2">
            <Link
              href="/perfil"
              onClick={closeMobileSidebar}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-neutral-500/5 transition-all interactive",
                "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                sidebarCollapsed && "lg:justify-center"
              )}
              title={sidebarCollapsed ? "Configurações" : undefined}
            >
              <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>Configurações</span>}
            </Link>

            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSidebar}
              className={cn(
                "hidden lg:flex w-full items-center gap-3 px-3 h-10 text-muted-foreground hover:text-foreground hover:bg-neutral-500/5",
                sidebarCollapsed && "justify-center"
              )}
              aria-label={sidebarCollapsed ? "Expandir sidebar" : "Recolher sidebar"}
            >
              <ChevronLeft
                className={cn("w-5 h-5 transition-transform duration-300", sidebarCollapsed && "rotate-180")}
                aria-hidden="true"
              />
              {!sidebarCollapsed && <span className="text-sm">Recolher Menu</span>}
            </Button>

            {/* User Profile Summary */}
            {session?.user && (
              <div className={cn(
                "flex items-center gap-3 px-3 py-3 rounded-xl bg-muted/30 border border-border/5",
                sidebarCollapsed && "lg:justify-center lg:px-0 lg:bg-transparent lg:border-none"
              )}>
                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-primary/20 text-primary text-xs font-bold shrink-0 border border-primary/20">
                   {getInitials(session.user.name ?? "U")}
                </div>
                {!sidebarCollapsed && (
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-sm font-semibold truncate text-foreground">{session.user.name}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mt-0.5">
                      {ROLE_LABELS[p.role] || p.role}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </nav>
      </aside>
    </>
  );
}
