import { Role } from "@prisma/client";

const RESTRICTED_PAGE_ROLES: Record<string, readonly Role[]> = {
  "/setores": [Role.MASTER, Role.ADMIN],
  "/usuarios": [Role.MASTER, Role.ADMIN, Role.GERENTE],
};

export function canAccessPage(role: Role, pathname: string): boolean {
  const normalizedPath =
    pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const restrictedPage = Object.keys(RESTRICTED_PAGE_ROLES).find(
    (page) => normalizedPath === page || normalizedPath.startsWith(`${page}/`)
  );

  return (
    !restrictedPage || RESTRICTED_PAGE_ROLES[restrictedPage].includes(role)
  );
}
