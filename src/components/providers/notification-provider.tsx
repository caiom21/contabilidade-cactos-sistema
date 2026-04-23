"use client";

import { createContext, useContext, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

const NotificationContext = createContext({});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();

  useEffect(() => {
    if (!session?.user?.id) return;

    // Assinar canal de documentos para este usuário/portfólio
    // v6.0 — TDAID Ciclo 2
    const channel = supabase
      .channel("document-updates")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "documents",
        },
        (payload: any) => {
          const oldStatus = payload.old.status;
          const newStatus = payload.new.status;
          const fileName = payload.new.fileName;

          // Critério de Aceitação 1: Mudança SCANNING -> CONCLUIDO
          if (oldStatus === "SCANNING" && newStatus === "CONCLUIDO") {
            toast.success(`Processamento concluído: ${fileName}`, {
              description: "O cálculo tributário já está disponível.",
              duration: 5000,
            });
          }

          // Critério de Aceitação 2: Vírus Detectado
          if (newStatus === "VIRUS_DETECTED") {
            toast.error(`⚠️ Ameaça Detectada: ${fileName}`, {
              description: "O arquivo foi movido para quarentena por segurança.",
              duration: 10000,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  return (
    <NotificationContext.Provider value={{}}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
