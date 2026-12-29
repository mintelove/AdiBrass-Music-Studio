import React, { createContext, useCallback, useEffect, useState } from 'react';
import type { AdminUser, LoginPayload, UpdateProfilePayload } from '../types/auth';
import { authService } from '../services/authService';
import { setUnauthorizedHandler } from '../services/api';

interface AuthContextValue {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  login: (payload: LoginPayload) => Promise<AdminUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<string>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback(() => {
    setAdmin(null);
    setSessionExpired(true);
  }, []);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const currentAdmin = await authService.getMe();
      setAdmin(currentAdmin);
    } catch {
      setAdmin(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const currentAdmin = await authService.getMe();
        if (active) setAdmin(currentAdmin);
      } catch {
        if (active) setAdmin(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const loggedIn = await authService.login(payload);
    setAdmin(loggedIn);
    setSessionExpired(false);
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setAdmin(null);
      setSessionExpired(false);
    }
  }, []);

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    const { admin: updated, message } = await authService.updateProfile(payload);
    setAdmin(updated);
    return message;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin),
        isInitializing,
        sessionExpired,
        clearSessionExpired,
        login,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
