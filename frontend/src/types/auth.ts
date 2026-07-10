export type UserRole = 'admin' | 'viewer' | 'submitter';

export interface User {
  id: number;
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
  email: string;
  role: UserRole;
  entity_code: string | null;
  country: string | null;
  must_change_password: boolean;
  is_active: boolean;
  created_at: string;
  last_login: string | null;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  role: UserRole;
  entity_code?: string;
  country?: string;
}

export interface ApiError {
  error: string;
  details?: Array<{ field: string; message: string }>;
}