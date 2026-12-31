import { create } from "zustand";
import { DocumentType, DocumentStatus } from "@prisma/client";

export interface DocumentFilters {
  search: string;
  clientId: string | null;
  documentType: DocumentType | null;
  status: DocumentStatus | null;
  categoryId: string | null;
  portfolioId: string | null;
  dueDateFrom: Date | null;
  dueDateTo: Date | null;
  page: number;
  limit: number;
}

interface FiltersState {
  filters: DocumentFilters;
  setSearch: (search: string) => void;
  setClientId: (clientId: string | null) => void;
  setDocumentType: (type: DocumentType | null) => void;
  setStatus: (status: DocumentStatus | null) => void;
  setCategoryId: (id: string | null) => void;
  setPortfolioId: (id: string | null) => void;
  setDateRange: (from: Date | null, to: Date | null) => void;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  resetFilters: () => void;
}

const defaultFilters: DocumentFilters = {
  search: "",
  clientId: null,
  documentType: null,
  status: null,
  categoryId: null,
  portfolioId: null,
  dueDateFrom: null,
  dueDateTo: null,
  page: 1,
  limit: 20,
};

export const useFiltersStore = create<FiltersState>((set) => ({
  filters: { ...defaultFilters },

  setSearch: (search) =>
    set((s) => ({ filters: { ...s.filters, search, page: 1 } })),

  setClientId: (clientId) =>
    set((s) => ({ filters: { ...s.filters, clientId, page: 1 } })),

  setDocumentType: (documentType) =>
    set((s) => ({ filters: { ...s.filters, documentType, page: 1 } })),

  setStatus: (status) =>
    set((s) => ({ filters: { ...s.filters, status, page: 1 } })),

  setCategoryId: (categoryId) =>
    set((s) => ({ filters: { ...s.filters, categoryId, page: 1 } })),

  setPortfolioId: (portfolioId) =>
    set((s) => ({ filters: { ...s.filters, portfolioId, page: 1 } })),

  setDateRange: (dueDateFrom, dueDateTo) =>
    set((s) => ({ filters: { ...s.filters, dueDateFrom, dueDateTo, page: 1 } })),

  setPage: (page) =>
    set((s) => ({ filters: { ...s.filters, page } })),

  setLimit: (limit) =>
    set((s) => ({ filters: { ...s.filters, limit, page: 1 } })),

  resetFilters: () => set({ filters: { ...defaultFilters } }),
}));
