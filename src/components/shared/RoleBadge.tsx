import { Role } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Shield, User, Star, Settings, Briefcase, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";

interface RoleBadgeProps {
  role: Role;
  className?: string;
}

const ROLE_CONFIG: Record<Role, { label: string; icon: any; color: string }> = {
  MASTER: { label: "Master", icon: Shield, color: "bg-red-500/10 text-red-500 border-red-500/20" },
  ADMIN: { label: "Admin", icon: Settings, color: "bg-orange-500/10 text-orange-500 border-orange-500/20" },
  GERENTE: { label: "Gerente", icon: Star, color: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  COORDENADOR: { label: "Coord", icon: Briefcase, color: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  USUARIO_COMUM: { label: "Usuário", icon: User, color: "bg-green-500/10 text-green-500 border-green-500/20" },
  ATENDE: { label: "Atende", icon: Headphones, color: "bg-gray-500/10 text-gray-400 border-gray-500/20" },
};

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.USUARIO_COMUM;
  const Icon = config.icon;

  return (
    <Badge 
      variant="outline" 
      className={cn("gap-1.5 font-bold uppercase tracking-wider text-[10px] py-0.5", config.color, className)}
    >
      <Icon className="w-3 h-3" />
      {config.label}
    </Badge>
  );
}
