export type UserRole = 'admin' | 'viewer' | 'submitter';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  entity_code: string | null;
  country: string | null;
  must_change_password: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  user: User;
}

export interface MeResponse {
  authenticated: boolean;
  user: User;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface UserListItem {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  entity_code: string | null;
  country: string | null;
  must_change_password: boolean;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  last_login: string | null;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  entity_code?: string;
  country?: string;
}

export interface ApiError {
  error: string;
  code?: string;
  retry_after_seconds?: number;
  details?: Array<{ field: string; message: string }>;
}