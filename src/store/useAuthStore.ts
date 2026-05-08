import { create } from "zustand";
import { UserRole } from "@prisma/client";

interface AuthState {
  userId: string | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  setAuth: (userId: string, role: UserRole) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  role: null,
  isAuthenticated: false,
  setAuth: (userId, role) => set({ userId, role, isAuthenticated: true }),
  logout: () => set({ userId: null, role: null, isAuthenticated: false }),
}));
