import { create } from "zustand";
import { Role } from "@prisma/client";

interface AuthState {
  userId: string | null;
  tenantId: string | null;
  role: Role | null;
  isAuthenticated: boolean;
  setAuth: (userId: string, role: Role, tenantId: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  tenantId: null,
  role: null,
  isAuthenticated: false,
  setAuth: (userId, role, tenantId) => set({ userId, role, tenantId, isAuthenticated: true }),
  logout: () => set({ userId: null, role: null, tenantId: null, isAuthenticated: false }),
}));
