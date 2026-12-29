import { apiRequest } from './api';
import type {
  AdminUser,
  ApiSuccess,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  HealthStatus,
  LoginPayload,
  ResetPasswordPayload,
  UpdateProfilePayload,
} from '../types/auth';

export const authService = {
  async getHealth(): Promise<HealthStatus> {
    const res = await apiRequest<ApiSuccess<HealthStatus>>('/api/health', {
      method: 'GET',
      skipAuthRedirect: true,
    });
    return res.data;
  },

  async login(payload: LoginPayload): Promise<AdminUser> {
    const res = await apiRequest<ApiSuccess<{ admin: AdminUser; expiresIn: string }>>(
      '/api/auth/login',
      {
        method: 'POST',
        body: payload,
        skipAuthRedirect: true,
      }
    );
    return res.data.admin;
  },

  async logout(): Promise<void> {
    await apiRequest<ApiSuccess<null>>('/api/auth/logout', {
      method: 'POST',
      skipAuthRedirect: true,
    });
  },

  async getMe(): Promise<AdminUser> {
    const res = await apiRequest<ApiSuccess<{ admin: AdminUser }>>('/api/auth/me', {
      method: 'GET',
      skipAuthRedirect: true,
    });
    return res.data.admin;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<{ admin: AdminUser; message: string }> {
    const res = await apiRequest<ApiSuccess<{ admin: AdminUser }>>('/api/auth/profile', {
      method: 'PATCH',
      body: payload,
    });
    return {
      admin: res.data.admin,
      message: res.message || 'Profile updated successfully.',
    };
  },

  async changePassword(payload: ChangePasswordPayload): Promise<string> {
    const res = await apiRequest<ApiSuccess<null>>('/api/auth/change-password', {
      method: 'POST',
      body: payload,
    });
    return res.message || 'Password updated successfully.';
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<string> {
    const res = await apiRequest<ApiSuccess<null>>('/api/auth/forgot-password', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    });
    return res.message || 'If an active account matches, recovery instructions have been generated.';
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<string> {
    const res = await apiRequest<ApiSuccess<null>>('/api/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    });
    return res.message || 'Password has been reset successfully.';
  },
};
