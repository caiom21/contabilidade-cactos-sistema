import { Role } from "@prisma/client";

/**
 * Define a ordem de poder dos papéis.
 * MASTER (0) é o mais alto, ATENDE (5) o mais baixo.
 */
export const ROLE_HIERARCHY_LEVEL: Record<Role, number> = {
  MASTER: 0,
  ADMIN: 1,
  GERENTE: 2,
  COORDENADOR: 3,
  USUARIO_COMUM: 4,
  ATENDE: 5,
};

/**
 * Verifica se um papel tem autoridade sobre outro baseado no nível numérico.
 */
export function hasAuthorityOver(actorRole: Role, targetRole: Role): boolean {
  return ROLE_HIERARCHY_LEVEL[actorRole] < ROLE_HIERARCHY_LEVEL[targetRole];
}

/**
 * Verifica se um papel é pelo menos um determinado nível.
 */
export function isAtLeast(currentRole: Role, requiredRole: Role): boolean {
  return ROLE_HIERARCHY_LEVEL[currentRole] <= ROLE_HIERARCHY_LEVEL[requiredRole];
}

export interface HierarchyContext {
  actorId: string;
  actorRole: Role;
  actorTenantId: string;
  actorSectorIds?: string[];
  actorIsCoordinator?: boolean;
}

/**
 * Determina se o ator pode visualizar ou gerenciar o alvo baseado na hierarquia e multitenancy.
 */
export function canManageUser(actor: HierarchyContext, target: { id: string, role: Role, tenantId: string, reportsToId?: string | null, sectorIds?: string[] }): boolean {
  // 1. Diferentes tenants nunca se vêem (exceto se MASTER?) 
  // Nota: MASTER é por tenant no nosso schema atual, se fosse global seria diferente.
  if (actor.actorTenantId !== target.tenantId) return false;

  // 2. MASTER vê todos no seu tenant
  if (actor.actorRole === Role.MASTER) return true;

  // 3. ADMIN vê todos abaixo dele no seu tenant
  if (actor.actorRole === Role.ADMIN) {
    return hasAuthorityOver(Role.ADMIN, target.role);
  }

  // 4. GERENTE vê todos abaixo dele e quem reporta a ele
  if (actor.actorRole === Role.GERENTE) {
    if (target.reportsToId === actor.actorId) return true;
    return hasAuthorityOver(Role.GERENTE, target.role);
  }

  // 5. COORDENADOR vê apenas quem é do mesmo setor e de nível inferior
  if (actor.actorRole === Role.COORDENADOR) {
    const commonSectors = actor.actorSectorIds?.filter(s => target.sectorIds?.includes(s)) || [];
    if (commonSectors.length > 0 && hasAuthorityOver(Role.COORDENADOR, target.role)) {
      return true;
    }
  }

  return false;
}
