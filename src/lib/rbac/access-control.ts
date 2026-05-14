/**
 * Access Control — Camada de aplicação para RBAC dinâmico
 * Espelha as funções SQL user_can_access_client() e check_document_permission()
 * SDD v5.0
 */

// Simples cache TTL para permissões (evitar queries repetidas no mesmo request cycle)
const permissionCache = new Map<string, { value: boolean; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

function getCached(key: string): boolean | null {
  const entry = permissionCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    permissionCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCache(key: string, value: boolean) {
  // Limpar cache se estiver muito grande
  if (permissionCache.size > 1000) {
    permissionCache.clear();
  }
  permissionCache.set(key, { value, expires: Date.now() + CACHE_TTL });
}

/**
 * Verifica se um usuário tem acesso a um cliente específico.
 * Hierarquia: ADMIN > responsible_user > portfolio member > direct permission
 */
export async function userCanAccessClient(
  userId: string,
  clientId: string
): Promise<boolean> {
  const cacheKey = `access:${userId}:${clientId}`;
  const cached = getCached(cacheKey);
  if (cached !== null) return cached;

  const { prisma } = await import("@/lib/db");

  // 1. Buscar role
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    setCache(cacheKey, false);
    return false;
  }

  // 2. ADMIN acessa tudo
  // MASTER e ADMIN têm acesso total
  if (user.role === "MASTER" || user.role === "ADMIN") {
    setCache(cacheKey, true);
    return true;
  }

  // 3. É responsável direto?
  const isResponsible = await prisma.client.count({
    where: { id: clientId, responsibleUserId: userId, isActive: true },
  });
  if (isResponsible > 0) {
    setCache(cacheKey, true);
    return true;
  }

  // 4. Está em portfólio que contém o cliente?
  const inPortfolio = await prisma.portfolioMember.count({
    where: {
      userId,
      portfolio: {
        isActive: true,
        clients: { some: { clientId } },
      },
    },
  });
  if (inPortfolio > 0) {
    setCache(cacheKey, true);
    return true;
  }

  // 5. Permissão direta?
  const directPermission = await prisma.userPermission.count({
    where: {
      userId,
      resourceType: "CLIENT",
      resourceId: clientId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  const hasAccess = directPermission > 0;
  setCache(cacheKey, hasAccess);
  return hasAccess;
}

/**
 * Verifica permissão granular em um documento específico.
 * Valida acesso ao client + permissão por categoria.
 */
export async function checkDocumentPermission(
  userId: string,
  documentId: string,
  action: "VIEW" | "UPLOAD" | "DOWNLOAD" | "DELETE"
): Promise<boolean> {
  const cacheKey = `doc:${userId}:${documentId}:${action}`;
  const cached = getCached(cacheKey);
  if (cached !== null) return cached;

  const { prisma } = await import("@/lib/db");

  // Buscar documento com client e category
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { clientId: true, categoryId: true },
  });
  if (!doc) {
    setCache(cacheKey, false);
    return false;
  }

  // Verificar acesso ao client
  const canAccessClient = await userCanAccessClient(userId, doc.clientId);
  if (!canAccessClient) {
    setCache(cacheKey, false);
    return false;
  }

  // Buscar role
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!user) {
    setCache(cacheKey, false);
    return false;
  }

  // ADMIN pode tudo
  if (user.role === "MASTER" || user.role === "ADMIN") {
    setCache(cacheKey, true);
    return true;
  }

  // MANAGER pode tudo exceto DELETE (Regra v11.2)
  if (user.role === "MANAGER" && action !== "DELETE") {
    setCache(cacheKey, true);
    return true;
  }

  // AUXILIARY: verificar permissão granular por categoria
  if (doc.categoryId) {
    const catPermission = await prisma.userPermission.count({
      where: {
        userId,
        resourceType: "CATEGORY",
        resourceId: doc.categoryId,
        actions: { has: action },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (catPermission > 0) {
      setCache(cacheKey, true);
      return true;
    }
  }

  // Fallback: AUXILIARY pode VIEW e DOWNLOAD se tem acesso ao client
  const allowed = action === "VIEW" || action === "DOWNLOAD";
  setCache(cacheKey, allowed);
  return allowed;
}

/**
 * Limpar cache de permissões (após alterações de RBAC)
 */
export function clearPermissionCache() {
  permissionCache.clear();
}
