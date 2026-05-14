import { useSession } from "next-auth/react";
import { Role } from "@prisma/client";
import { Action, Resource, hasPermission, isAtLeast } from "@/types/rbac";
import { useMemo } from "react";

export function usePermissions() {
  const { data: session, status } = useSession();

  const permissions = useMemo(() => {
    const user = session?.user;
    const role = user?.role || Role.USUARIO_COMUM;
    const tenantId = user?.tenantId;

    return {
      role,
      tenantId,
      isLoading: status === "loading",
      isAuthenticated: status === "authenticated",
      
      // Helpers
      can: (action: Action, resource: Resource) => hasPermission(role, action, resource),
      isAtLeast: (targetRole: Role) => isAtLeast(role, targetRole),
      
      // Shortcuts
      isMaster: role === Role.MASTER,
      isAdmin: role === Role.MASTER || role === Role.ADMIN,
      isManager: role === Role.MASTER || role === Role.ADMIN || role === Role.GERENTE,
      isCoordinator: role === Role.COORDENADOR,
    };
  }, [session, status]);

  return permissions;
}
