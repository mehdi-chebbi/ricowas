import { create } from 'zustand';
import { viewerNOService, type ViewerFilters } from '../services/viewer-no.service';
import type { NORequest, NOStatus } from '../types/no-request';

interface ViewerNOState {
  // List
  items: NORequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isLoading: boolean;

  // Filters
  filters: ViewerFilters;
  filterOptions: { entityCodes: string[]; countries: string[] };

  // Stats
  stats: {
    total: number;
    total_budget: number;
    by_status: Record<string, number>;
    by_entity: Array<{ entity_code: string; count: number; total_budget: number }>;
    by_month: Array<{ month: string; count: number }>;
  } | null;
  statsLoading: boolean;

  // Actions
  fetchList: (params?: { page?: number; filters?: Partial<ViewerFilters> }) => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchFilterOptions: () => Promise<void>;
  setFilters: (filters: Partial<ViewerFilters>) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
  updateStatus: (id: number, status: NOStatus, dateOfApprobation?: string, comment?: string) => Promise<NORequest>;
}

const DEFAULT_FILTERS: ViewerFilters = {
  sort: 'created_at',
  sort_dir: 'desc',
};

export const useViewerNOStore = create<ViewerNOState>((set, get) => ({
  items: [],
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 0,
  isLoading: false,

  filters: { ...DEFAULT_FILTERS },
  filterOptions: { entityCodes: [], countries: [] },

  stats: null,
  statsLoading: false,

  fetchList: async (params) => {
    set({ isLoading: true });
    try {
      const { page: currentPage, limit, filters } = get();
      const newFilters = params?.filters ? { ...filters, ...params.filters } : filters;
      const res = await viewerNOService.list(
        params?.page ?? currentPage,
        limit,
        newFilters,
      );
      set({
        items: res.data,
        total: res.total,
        page: res.page,
        totalPages: res.total_pages,
        filters: newFilters,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  fetchStats: async () => {
    set({ statsLoading: true });
    try {
      const stats = await viewerNOService.getStats();
      set({ stats, statsLoading: false });
    } catch {
      set({ statsLoading: false });
    }
  },

  fetchFilterOptions: async () => {
    try {
      const options = await viewerNOService.getFilterOptions();
      set({ filterOptions: options });
    } catch {
      // silent
    }
  },

  setFilters: (newFilters) => {
    set((state) => ({ filters: { ...state.filters, ...newFilters }, page: 1 }));
  },

  setPage: (page) => set({ page }),

  resetFilters: () => {
    set({ filters: { ...DEFAULT_FILTERS }, page: 1 });
  },

  updateStatus: async (id, status, dateOfApprobation, comment) => {
    const updated = await viewerNOService.updateStatus(id, {
      status,
      date_of_approbation: dateOfApprobation,
      comment,
    });
    // Update item in local list
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? updated : item)),
    }));
    return updated;
  },
}));