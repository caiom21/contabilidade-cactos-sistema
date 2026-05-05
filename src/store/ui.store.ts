import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarCollapsed: boolean;
  sidebarMobileOpen: boolean;
  searchModalOpen: boolean;
  uploadModalOpen: boolean;
  selectionModeActive: boolean;
  
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  
  setSearchModalOpen: (open: boolean) => void;
  setUploadModalOpen: (open: boolean) => void;
  setSelectionModeActive: (active: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      sidebarMobileOpen: false,
      searchModalOpen: false,
      uploadModalOpen: false,
      selectionModeActive: false,

      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

      setSidebarCollapsed: (collapsed) =>
        set({ sidebarCollapsed: collapsed }),

      openMobileSidebar: () => set({ sidebarMobileOpen: true }),
      closeMobileSidebar: () => set({ sidebarMobileOpen: false }),

      setSearchModalOpen: (open) => set({ searchModalOpen: open }),
      setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
      setSelectionModeActive: (active) => set({ selectionModeActive: active }),
    }),
    {
      name: "cactos-ui",
      partialize: (state) => ({ 
        sidebarCollapsed: state.sidebarCollapsed 
      }),
    }
  )
);
