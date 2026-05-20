import { prisma } from "@/lib/db";
import { DemandAlertStatus } from "@prisma/client";
import { getBoss, QUEUE_DEMAND_ALERT } from "@/lib/queue/boss";

export class DemandAlertService {
  /**
   * Agendamento de um alerta para uma demanda.
   * Persiste no BD e agenda o job no pg-boss.
   */
  static async scheduleAlert(demandId: string, alertTime: Date) {
    return prisma.$transaction(async (tx) => {
      // 1. Criar registro no banco
      const alert = await tx.demandAlert.create({
        data: {
          demandId,
          scheduledAt: alertTime,
          status: DemandAlertStatus.PENDING,
        },
      });

      // 2. Agendar job no pg-boss
      const boss = await getBoss();
      await boss.send(QUEUE_DEMAND_ALERT, { alertId: alert.id }, {
        startAfter: Math.max(0, (alertTime.getTime() - Date.now()) / 1000),
      });

      return alert;
    });
  }

  /**
   * Cancela todos os alertas pendentes de uma demanda.
   * Marca como CANCELLED no BD e remove jobs pendentes do pg-boss.
   */
  static async cancelAlerts(demandId: string) {
    return prisma.$transaction(async (tx) => {
      // 1. Encontrar alertas pendentes
      const pendingAlerts = await tx.demandAlert.findMany({
        where: { demandId, status: DemandAlertStatus.PENDING },
      });

      if (pendingAlerts.length === 0) return;

      // 2. Marcar como CANCELLED no banco
      await tx.demandAlert.updateMany({
        where: { id: { in: pendingAlerts.map(a => a.id) } },
        data: { status: DemandAlertStatus.CANCELLED },
      });

      // 3. Remover do pg-boss
      const boss = await getBoss();
      for (const alert of pendingAlerts) {
        // pg-boss não tem "cancelar job pelo dado", então esperamos que
        // o worker valide o status no banco antes de processar.
        // Se precisar de remoção física:
        // await boss.cancel(jobId); // Exige salvar o jobId no registro de alerta
      }
    });
  }
}
