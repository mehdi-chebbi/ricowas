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

export interface CreateNORequest {
  submitter_name: string;
  reference_no: string;
  date_of_submission: string;
  title: string;
  activities?: string;
  budget_demanded?: number;
  comments?: string;
}

export interface UpdateNORequest {
  submitter_name?: string;
  reference_no?: string;
  date_of_submission?: string;
  title?: string;
  activities?: string | null;
  budget_demanded?: number | null;
  comments?: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}