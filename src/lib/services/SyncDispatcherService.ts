import { prisma } from '@/lib/prisma';

export class SyncDispatcherService {
  /**
   * Dispatches sync tasks for all users authorized to view the client's documents.
   * This should be called after a document is successfully saved/parsed.
   */
  static async dispatchTasksForDocument(documentId: string, clientId: string): Promise<void> {
    // Find users connected to the client's portfolio via sectors
    const authorizedUsers = await prisma.user.findMany({
      where: {
        sectors: {
          some: {
            sector: {
              portfolios: {
                some: {
                  clients: {
                    some: {
                      clientId: clientId
                    }
                  }
                }
              }
            }
          }
        },
        // Only dispatch to users who have an active sync config
        syncConfigs: { isNot: null }
      },
      select: { id: true }
    });

    if (!authorizedUsers.length) return;

    // Create PENDING SyncTasks
    const tasks = authorizedUsers.map(u => ({
      documentId,
      userId: u.id,
      status: 'PENDING' as const
    }));

    await prisma.localSyncTask.createMany({
      data: tasks,
      skipDuplicates: true // Prevents crashing if task already exists for this document/user
    });
  }
}
