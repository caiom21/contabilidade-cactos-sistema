"use client";

import { redirect } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { SearchModal } from "@/components/layout/SearchModal";
import { useUIStore } from "@/store/ui.store";
import { cn } from "@/lib/utils";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const { sidebarCollapsed } = useUIStore();

  if (status === "unauthenticated") {
    redirect("/login");
  }

  if (status === "loading") {
    return null; // Or a full-screen loader
  }

  return (
    <div className="flex min-h-screen min-w-0 max-w-full bg-background">
      {/* Skip link for WCAG 2.1 AA */}
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo principal
      </a>

      <Sidebar />
      <SearchModal />
      
      {/* Content offset: dynamic based on sidebar state */}
      <div 
        className={cn(
          "flex min-w-0 max-w-full flex-1 flex-col transition-all duration-300 ease-in-out",
          sidebarCollapsed ? "lg:ml-20" : "lg:ml-[280px]"
        )}
      >
        <Header />
        
        {/* Content below fixed header */}
        <main className="min-w-0 max-w-full flex-1 pt-16" id="main-content" role="main">
          {children}
        </main>
      </div>
    </div>
  );
}
