export type UserRole = 'admin' | 'viewer' | 'submitter';

export interface User {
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

export interface UserWithHash extends User {
  password_hash: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  role: UserRole;
  entity_code?: string;
  country?: string;
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface ResetPasswordRequest {
  new_password: string;
}