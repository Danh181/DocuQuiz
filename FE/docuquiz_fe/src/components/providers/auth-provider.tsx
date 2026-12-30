"use client";

import * as React from "react";
import { tokenStorage } from "@/lib/api";
import { authService } from "@/services";
import type {
  LoginRequest,
  RegisterRequest,
  UserProfileResponse,
  UserQuotaResponse,
} from "@/types/api";

interface AuthContextValue {
  user: UserProfileResponse | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (credentials: LoginRequest) => Promise<UserProfileResponse>;
  googleLogin: (idToken: string) => Promise<UserProfileResponse>;
  register: (payload: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserProfileResponse | null>;
  updateQuota: (quota: UserQuotaResponse) => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const refreshUser = React.useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return null;
    }

    try {
      const res = await authService.getMe();
      setUser(res.data);
      return res.data;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await refreshUser();
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    const unsubscribe = tokenStorage.onAuthFailure(() => {
      setUser(null);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [refreshUser]);

  const login = React.useCallback(async (credentials: LoginRequest) => {
    const tokenRes = await authService.login(credentials);
    tokenStorage.setTokens(tokenRes.accessToken, tokenRes.refreshToken);
    const meRes = await authService.getMe();
    setUser(meRes.data);
    return meRes.data;
  }, []);

  const googleLogin = React.useCallback(async (idToken: string) => {
    const tokenRes = await authService.googleLogin({ idToken });
    tokenStorage.setTokens(tokenRes.accessToken, tokenRes.refreshToken);
    const meRes = await authService.getMe();
    setUser(meRes.data);
    return meRes.data;
  }, []);

  const register = React.useCallback(async (payload: RegisterRequest) => {
    await authService.register(payload);
  }, []);

  const logout = React.useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch {
      // Ignore logout network error and clear local tokens anyway.
    } finally {
      tokenStorage.clearTokens();
      setUser(null);
    }
  }, []);

  const updateQuota = React.useCallback((quota: UserQuotaResponse) => {
    setUser((prev) => (prev ? { ...prev, quota } : prev));
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "Admin",
      login,
      googleLogin,
      register,
      logout,
      refreshUser,
      updateQuota,
    }),
    [user, isLoading, login, googleLogin, register, logout, refreshUser, updateQuota]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
