export interface AdminUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'admin';
  isActive: boolean;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSuccess<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

export interface HealthStatus {
  service: string;
  status: string;
  phase: string;
  timezone: string;
  timestamp: string;
  database: {
    state: 'connected' | 'connecting' | 'disconnected' | 'disconnecting' | 'unknown';
    connected: boolean;
    database: string;
    configured: boolean;
    lastError: string | null;
  };
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface UpdateProfilePayload {
  name: string;
  username: string;
  email: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordPayload {
  identifier: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
  confirmPassword: string;
}
