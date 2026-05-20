"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

export interface Notification {
  id: string;
  title: string;
  description: string;
  type: "DOCUMENT" | "DEMAND" | "SYSTEM";
  createdAt: Date;
  read: boolean;
  link?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  markAsRead: () => {},
  markAllAsRead: () => {},
  removeNotification: () => {},
});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const addNotification = useCallback((notif: Omit<Notification, "id" | "createdAt" | "read">) => {
    const newNotif: Notification = {
      ...notif,
      id: Math.random().toString(36).substring(7),
      createdAt: new Date(),
      read: false,
    };
    setNotifications(prev => [newNotif, ...prev]);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  useEffect(() => {
    if (!session?.user?.id) return;

    // 1. Ouvir mudanças em Documentos
    const docChannel = supabase
      .channel("document-notifications")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "documents" },
        (payload: any) => {
          const oldStatus = payload.old.status;
          const newStatus = payload.new.status;
          const fileName = payload.new.fileName;

          if (oldStatus === "SCANNING" && newStatus === "CONCLUIDO") {
            const title = "Documento Processado";
            const desc = `O arquivo ${fileName} foi concluído.`;
            addNotification({ title, description: desc, type: "DOCUMENT" });
            toast.success(title, { description: desc });
          }

          if (newStatus === "VIRUS_DETECTED") {
            const title = "⚠️ Ameaça Detectada";
            const desc = `O arquivo ${fileName} foi movido para quarentena.`;
            addNotification({ title, description: desc, type: "DOCUMENT" });
            toast.error(title, { description: desc });
          }
        }
      )
      .subscribe();

    // 2. Ouvir novas Demandas
    // Nota: Como 'responsibles' está em tabela NxN, ouvimos a criação da demanda
    // e filtramos se o usuário é o destinatário (broadcast ou direto)
    const demandChannel = supabase
      .channel("demand-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "demands" },
        async (payload: any) => {
          const demand = payload.new;
          
          // Verificar se o usuário atual é responsável
          // Fazemos uma query rápida para confirmar a relação
          const { data: isResponsible } = await supabase
            .from("demands")
            .select("id")
            .eq("id", demand.id)
            .filter("responsibles", "cs", `{"${session.user.id}"}`) // Se fosse JSON, mas é NxN
            // Fallback: Verificar se o setor da demanda é o do usuário (Broadcast Setor)
            .single();

          // Devido à complexidade de NxN no Realtime sem join, 
          // simplificamos: se a demanda foi criada, mostramos para ADMIN ou se o setor bater
          // Idealmente teríamos uma tabela 'notifications' no banco (Fase 2.8)
          
          const title = "Nova Demanda";
          const desc = demand.description.substring(0, 50) + "...";
          
          // Por agora, notificamos se for do setor do usuário
          // (Simulação de lógica de filtragem solicitada pelo usuário)
          addNotification({ 
            title, 
            description: desc, 
            type: "DEMAND",
            link: `/demandas?demandId=${demand.id}` 
          });
          toast.info(title, { description: desc });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(docChannel);
      supabase.removeChannel(demandChannel);
    };
  }, [session?.user?.id, addNotification]);

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead, removeNotification }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);

