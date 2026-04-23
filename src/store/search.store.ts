import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SearchState {
  query: string;
  results: any[];
  history: string[];
  isSearching: boolean;
  
  setQuery: (query: string) => void;
  setResults: (results: any[]) => void;
  addHistory: (item: string) => void;
  clearHistory: () => void;
  setIsSearching: (isSearching: boolean) => void;
  reset: () => void;
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      query: "",
      results: [],
      history: [],
      isSearching: false,

      setQuery: (query) => set({ query }),
      setResults: (results) => set({ results }),
      
      addHistory: (item) => set((state) => {
        const newHistory = [item, ...state.history.filter(h => h !== item)].slice(0, 5);
        return { history: newHistory };
      }),
      
      clearHistory: () => set({ history: [] }),
      
      setIsSearching: (isSearching) => set({ isSearching }),
      
      reset: () => set({ query: "", results: [], isSearching: false }),
    }),
    {
      name: "cactos-search",
      partialize: (state) => ({ history: state.history }),
    }
  )
);
