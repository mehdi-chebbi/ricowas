import api from './api';
import type {
  NORequest,
  PaginatedNORequests,
  NOStatusCounts,
} from '../types/no-request';

export const noRequestService = {
  /** List submitter's own NO requests (paginated). */
  async list(params?: { page?: number; limit?: number; status?: string }): Promise<PaginatedNORequests> {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.status) searchParams.set('status', params.status);

    const query = searchParams.toString();
    const res = await api.get<PaginatedNORequests>(`/no-requests${query ? `?${query}` : ''}`);
    return res.data;
  },

  /** Get a single NO request. */
  async getById(id: number): Promise<NORequest> {
    const res = await api.get<NORequest>(`/no-requests/${id}`);
    return res.data;
  },

  /** Create a new NO request (multipart/form-data). */
  async create(data: FormData): Promise<NORequest> {
    const res = await api.post<NORequest>('/no-requests', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  /** Update a NO request (multipart/form-data). */
  async update(id: number, data: FormData): Promise<NORequest> {
    const res = await api.put<NORequest>(`/no-requests/${id}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  /** Delete a NO request. */
  async delete(id: number): Promise<void> {
    await api.delete(`/no-requests/${id}`);
  },

  /** Get status counts for submitter. */
  async getStatusCounts(): Promise<NOStatusCounts> {
    const res = await api.get<NOStatusCounts>('/no-requests/status-counts');
    return res.data;
  },
};