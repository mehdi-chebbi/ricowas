import { create } from 'zustand';
import { noRequestService } from '../services/no-request.service';
import type { NORequest, NOStatusCounts } from '../types/no-request';

interface NORequestState {
  // List
  items: NORequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusFilter: string | undefined;
  statusCounts: NOStatusCounts;
  isLoading: boolean;
  isSubmitting: boolean;

  // Actions
  fetchList: (params?: { page?: number; status?: string }) => Promise<void>;
  fetchStatusCounts: () => Promise<void>;
  setPage: (page: number) => void;
  setStatusFilter: (status: string | undefined) => void;
  createRequest: (data: FormData) => Promise<NORequest>;
  updateRequest: (id: number, data: FormData) => Promise<NORequest>;
  deleteRequest: (id: number) => Promise<void>;
}

export const useNORequestStore = create<NORequestState>((set, get) => ({
  items: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 0,
  statusFilter: undefined,
  statusCounts: {},
  isLoading: false,
  isSubmitting: false,

  fetchList: async (params?: { page?: number; status?: string }) => {
    set({ isLoading: true });
    try {
      const { page: currentPage, limit, statusFilter } = get();
      const res = await noRequestService.list({
        page: params?.page ?? currentPage,
        limit,
        status: params?.status ?? statusFilter,
      });
      set({
        items: res.data,
        total: res.total,
        page: res.page,
        totalPages: res.total_pages,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  fetchStatusCounts: async () => {
    try {
      const counts = await noRequestService.getStatusCounts();
      set({ statusCounts: counts });
    } catch {
      // Silently fail — counts are non-critical
    }
  },

  setPage: (page: number) => set({ page }),

  setStatusFilter: (status: string | undefined) => {
    set({ statusFilter: status, page: 1 });
  },

  createRequest: async (data: FormData) => {
    set({ isSubmitting: true });
    try {
      const newRequest = await noRequestService.create(data);
      set({ isSubmitting: false });
      return newRequest;
    } catch (err) {
      set({ isSubmitting: false });
      throw err;
    }
  },

  updateRequest: async (id: number, data: FormData) => {
    set({ isSubmitting: true });
    try {
      const updated = await noRequestService.update(id, data);
      set({ isSubmitting: false });
      return updated;
    } catch (err) {
      set({ isSubmitting: false });
      throw err;
    }
  },

  deleteRequest: async (id: number) => {
    set({ isSubmitting: true });
    try {
      await noRequestService.delete(id);
      set({ isSubmitting: false });
    } catch (err) {
      set({ isSubmitting: false });
      throw err;
    }
  },
}));