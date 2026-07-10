export type NOStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'resubmission_required';

export interface NORequest {
  id: number;
  submitter_user_id: number;
  submitter_name: string;
  reference_no: string;
  date_of_submission: string;
  status: NOStatus;
  date_of_approbation: string | null;
  title: string;
  activities: string | null;
  budget_demanded: number | null;
  documents: string[];
  comments: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateNORequestData {
  submitter_name: string;
  reference_no: string;
  date_of_submission: string;
  title: string;
  activities?: string;
  budget_demanded?: number;
  comments?: string;
}

export interface UpdateNORequestData {
  submitter_name?: string;
  reference_no?: string;
  date_of_submission?: string;
  title?: string;
  activities?: string | null;
  budget_demanded?: number | null;
  comments?: string | null;
}

export interface PaginatedNORequests {
  data: NORequest[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface NOStatusCounts {
  [key: string]: number;
}

/** Status labels in French. */
export const STATUS_LABELS: Record<NOStatus, string> = {
  pending: 'En attente',
  under_review: "En cours d'examen",
  approved: 'Approuvé',
  rejected: 'Rejeté',
  resubmission_required: 'À resoumettre',
};

/** Status badge color classes. */
export const STATUS_COLORS: Record<NOStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  under_review: 'bg-blue-100 text-blue-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-red-100 text-red-700',
  resubmission_required: 'bg-orange-100 text-orange-700',
};

/** Statuses in which a submitter can edit/delete. */
export const EDITABLE_STATUSES: NOStatus[] = ['pending', 'resubmission_required'];