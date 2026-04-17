import { create } from "zustand";
import { Role } from "@prisma/client";

interface AuthState {
  userId: string | null;
  role: Role | null;
  isAuthenticated: boolean;
  setAuth: (userId: string, role: Role) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  role: null,
  isAuthenticated: false,

  setAuth: (userId, role) => set({ userId, role, isAuthenticated: true }),
  clearAuth: () => set({ userId: null, role: null, isAuthenticated: false }),
}));
