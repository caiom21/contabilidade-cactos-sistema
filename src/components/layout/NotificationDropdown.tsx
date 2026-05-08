"use client";

import * as React from "react";
import { Bell, FileText, LayoutList, Check, Trash2, ExternalLink } from "lucide-react";
import { useNotifications, Notification } from "@/components/providers/notification-provider";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";

export function NotificationDropdown() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, removeNotification } = useNotifications();
  const [open, setOpen] = React.useState(false);

  const getIcon = (type: Notification["type"]) => {
    switch (type) {
      case "DOCUMENT": return <FileText className="w-4 h-4 text-blue-500" />;
      case "DEMAND": return <LayoutList className="w-4 h-4 text-orange-500" />;
      default: return <Bell className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Alertas e Notificações"
            id="alerts-btn"
            className="hover:bg-neutral-500/5 relative group"
          >
            <Bell className="w-5 h-5 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary neon-glow ring-2 ring-background animate-pulse" />
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 p-0 glass border-border/10 shadow-2xl mt-1 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-4 border-b border-border/10">
          <h4 className="text-sm font-bold">Notificações</h4>
          {unreadCount > 0 && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-[10px] h-7 px-2 hover:bg-primary/10 text-primary"
              onClick={markAllAsRead}
            >
              Ler todas
            </Button>
          )}
        </div>
        
        <div className="max-h-[350px] overflow-y-auto custom-scrollbar">
          {notifications.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-12 h-12 bg-muted/30 rounded-full flex items-center justify-center mx-auto">
                <Bell className="w-6 h-6 text-muted-foreground/50" />
              </div>
              <p className="text-xs text-muted-foreground">Tudo em dia!</p>
            </div>
          ) : (
            <div className="divide-y divide-border/5">
              {notifications.map((n) => (
                <div 
                  key={n.id} 
                  className={cn(
                    "p-4 transition-colors relative group",
                    !n.read ? "bg-primary/5" : "hover:bg-muted/30"
                  )}
                >
                  <div className="flex gap-3">
                    <div className="mt-1">{getIcon(n.type)}</div>
                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className={cn("text-xs font-bold truncate", !n.read ? "text-foreground" : "text-muted-foreground")}>
                          {n.title}
                        </p>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {formatDistanceToNow(n.createdAt, { addSuffix: true, locale: ptBR })}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {n.description}
                      </p>
                      
                      <div className="flex items-center gap-2 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!n.read && (
                          <button 
                            onClick={() => markAsRead(n.id)}
                            className="text-[10px] flex items-center gap-1 text-primary hover:underline"
                          >
                            <Check className="w-3 h-3" /> Lida
                          </button>
                        )}
                        {n.link && (
                          <Link 
                            href={n.link} 
                            onClick={() => {
                              markAsRead(n.id);
                              setOpen(false);
                            }}
                            className="text-[10px] flex items-center gap-1 text-accent hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" /> Ver detalhes
                          </Link>
                        )}
                        <button 
                          onClick={() => removeNotification(n.id)}
                          className="text-[10px] flex items-center gap-1 text-destructive hover:underline ml-auto"
                        >
                          <Trash2 className="w-3 h-3" /> Remover
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {notifications.length > 0 && (
          <div className="p-2 border-t border-border/10 bg-muted/10">
            <Link href="/dashboard" onClick={() => setOpen(false)}>
              <Button variant="ghost" className="w-full h-8 text-[11px] hover:bg-muted/50">
                Ver todo o histórico
              </Button>
            </Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
