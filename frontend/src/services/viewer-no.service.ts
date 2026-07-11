import api from './api';
import type { NORequest, NOStatus, PaginatedNORequests } from '../types/no-request';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ViewerFilters {
  status?: NOStatus;
  entity_code?: string;
  country?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  sort?: string;
  sort_dir?: 'asc' | 'desc';
}

export interface ViewerStats {
  total: number;
  total_budget: number;
  by_status: Record<string, number>;
  by_entity: Array<{ entity_code: string; count: number; total_budget: number }>;
  by_month: Array<{ month: string; count: number }>;
}

export interface FilterOptions {
  entityCodes: string[];
  countries: string[];
}

export interface UpdateStatusData {
  status: NOStatus;
  date_of_approbation?: string;
  comment?: string;
}

// ─── Statistics ──────────────────────────────────────────────────────────────

export interface ProcessingTimeByEntity {
  entity_code: string;
  avg_days: number;
  min_days: number;
  max_days: number;
  count: number;
}

export interface ResubmissionRate {
  entity_code: string;
  total: number;
  resubmitted: number;
  rate: number;
}

export interface ActivityKeyword {
  keyword: string;
  count: number;
}

export interface Statistics {
  processingTimeByEntity: ProcessingTimeByEntity[];
  resubmissionRates: ResubmissionRate[];
  activityBreakdown: ActivityKeyword[];
}

// ─── Service ────────────────────────────────────────────────────────────────

export const viewerNOService = {
  /** List all NOs (paginated, filterable, sortable). */
  async list(page = 1, limit = 20, filters: ViewerFilters = {}): Promise<PaginatedNORequests> {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.entity_code) params.set('entity_code', filters.entity_code);
    if (filters.country) params.set('country', filters.country);
    if (filters.date_from) params.set('date_from', filters.date_from);
    if (filters.date_to) params.set('date_to', filters.date_to);
    if (filters.search) params.set('search', filters.search);
    if (filters.sort) params.set('sort', filters.sort);
    if (filters.sort_dir) params.set('sort_dir', filters.sort_dir);

    const res = await api.get<PaginatedNORequests>(`/no-requests/viewer?${params}`);
    return res.data;
  },

  /** Get dashboard statistics. */
  async getStats(): Promise<ViewerStats> {
    const res = await api.get<ViewerStats>('/no-requests/viewer/stats');
    return res.data;
  },

  /** Get process/efficiency statistics. */
  async getStatistics(): Promise<Statistics> {
    const res = await api.get<Statistics>('/no-requests/viewer/statistics');
    return res.data;
  },

  /** Get filter dropdown options (entity codes & countries). */
  async getFilterOptions(): Promise<FilterOptions> {
    const res = await api.get<FilterOptions>('/no-requests/viewer/filters');
    return res.data;
  },

  /** Get a single NO request. */
  async getById(id: number): Promise<NORequest> {
    const res = await api.get<NORequest>(`/no-requests/viewer/${id}`);
    return res.data;
  },

  /** Update NO status. */
  async updateStatus(id: number, data: UpdateStatusData): Promise<NORequest> {
    const res = await api.put<NORequest>(`/no-requests/viewer/${id}/status`, data);
    return res.data;
  },

  /** Build export download URL with current filters. */
  getExportURL(format: 'csv' | 'json', filters: ViewerFilters = {}): string {
    const params = new URLSearchParams();
    params.set('format', format);
    if (filters.status) params.set('status', filters.status);
    if (filters.entity_code) params.set('entity_code', filters.entity_code);
    if (filters.country) params.set('country', filters.country);
    if (filters.date_from) params.set('date_from', filters.date_from);
    if (filters.date_to) params.set('date_to', filters.date_to);
    if (filters.search) params.set('search', filters.search);
    return `/api/no-requests/viewer/export?${params}`;
  },
};