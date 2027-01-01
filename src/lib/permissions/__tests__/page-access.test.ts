import { Role } from "@prisma/client";
import { canAccessPage } from "../page-access";
import { hasPermission } from "../../../types/rbac";

describe("page access by role", () => {
  it.each([Role.MASTER, Role.ADMIN])(
    "%s can access sectors and users",
    (role) => {
      expect(canAccessPage(role, "/setores")).toBe(true);
      expect(canAccessPage(role, "/usuarios")).toBe(true);
    }
  );

  it("allows managers to access users but not sectors", () => {
    expect(canAccessPage(Role.GERENTE, "/usuarios")).toBe(true);
    expect(canAccessPage(Role.GERENTE, "/setores")).toBe(false);
  });

  it.each([Role.USUARIO_COMUM, Role.COORDENADOR, Role.ATENDE])(
    "%s cannot access sectors or users",
    (role) => {
      expect(canAccessPage(role, "/setores")).toBe(false);
      expect(canAccessPage(role, "/usuarios")).toBe(false);
    }
  );

  it("denies common users the corresponding API permissions too", () => {
    expect(hasPermission(Role.USUARIO_COMUM, "READ", "SECTOR")).toBe(false);
    expect(hasPermission(Role.USUARIO_COMUM, "READ", "USER")).toBe(false);
  });

  it("applies restrictions to nested page paths but leaves other pages unchanged", () => {
    expect(canAccessPage(Role.USUARIO_COMUM, "/usuarios/123")).toBe(false);
    expect(canAccessPage(Role.USUARIO_COMUM, "/documentos")).toBe(true);
  });
});
