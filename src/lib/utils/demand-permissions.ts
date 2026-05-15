import { DemandStatus, Role } from "@prisma/client";

export type DemandAction = 
  | 'accept'
  | 'comment'
  | 'attach_file'
  | 'change_status'
  | 'conclude'
  | 'cancel'
  | 'reassign'
  | 'edit_fields';

interface DemandContext {
  status: DemandStatus;
  userRole: Role;
  isAssignee: boolean;
  hasAccepted: boolean;
}

/**
 * Centraliza a lógica de permissões para ações em demandas.
 * Baseado no status da demanda, papel do usuário e estado de aceite.
 */
export function canPerformDemandAction(
  action: DemandAction,
  ctx: DemandContext
): { allowed: boolean; reason?: string } {
  const { status, userRole, isAssignee, hasAccepted } = ctx;
  
  const isManager = [Role.MASTER, Role.ADMIN, Role.GERENTE, Role.COORDENADOR].includes(userRole);

  // Status terminais bloqueiam a maioria das ações
  if (status === DemandStatus.CANCELADA || status === DemandStatus.FINALIZADA) {
    if (action === 'comment') return { allowed: true };
    return { allowed: false, reason: 'Demanda encerrada' };
  }

  switch (action) {
    case 'accept':
      if (!isAssignee) return { allowed: false, reason: 'Você não é responsável por esta demanda' };
      if (hasAccepted) return { allowed: false, reason: 'Você já aceitou esta demanda' };
      if (status !== DemandStatus.NOVA && status !== DemandStatus.ATRASADA) {
        return { allowed: false, reason: 'Demanda não está em estado de aceite' };
      }
      return { allowed: true };

    case 'comment':
      return { allowed: true };

    case 'attach_file':
      if (isManager) return { allowed: true };
      if (!isAssignee) return { allowed: false, reason: 'Apenas responsáveis podem anexar arquivos' };
      if (!hasAccepted) return { allowed: false, reason: 'Aceite a demanda primeiro para anexar arquivos' };
      return { allowed: true };

    case 'change_status':
    case 'conclude':
      if (isManager) return { allowed: true };
      if (!isAssignee) return { allowed: false, reason: 'Apenas responsáveis podem alterar o status' };
      if (!hasAccepted) return { allowed: false, reason: 'Aceite a demanda primeiro' };
      return { allowed: true };

    case 'cancel':
    case 'reassign':
    case 'edit_fields':
      // Apenas gestores podem realizar estas ações críticas
      if (!isManager) return { allowed: false, reason: 'Ação permitida apenas para gestores' };
      return { allowed: true };

    default:
      return { allowed: false, reason: 'Ação desconhecida' };
  }
}
