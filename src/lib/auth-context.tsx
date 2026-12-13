"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient, getStoredTokens, setStoredTokens } from "./api-client";

export type Role = "user" | "admin";
export type KycStatus = "not_submitted" | "pending" | "approved" | "rejected";

export interface NotificationPreferences {
  push_enabled: boolean;
  whale_alerts: boolean;
  fraud_alerts: boolean;
  trade_signals: boolean;
  order_updates: boolean;
  email_alerts: boolean;
  min_whale_usd: number;
}

export interface UserPreferences {
  timezone: string;
  default_exchange: string;
  favorite_symbols: string[];
  notifications: NotificationPreferences;
}

export interface UserPublic {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
  is_active: boolean;
  is_verified: boolean;
  kyc_status?: KycStatus;
  kyc_verified_at?: string | null;
  mfa_enabled: boolean;
  oauth_providers: string[];
  preferences: UserPreferences;
  created_at: string;
  last_login_at: string | null;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
}

export interface AuthResponse {
  mfa_required: boolean;
  verification_required?: boolean;
  mfa_token?: string | null;
  tokens?: TokenPair | null;
  user?: UserPublic | null;
}

interface AuthContextValue {
  user: UserPublic | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  refreshUser: () => Promise<void>;
  applyAuthResponse: (res: AuthResponse) => void;
  logout: (allDevices?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiClient.get<UserPublic>("/auth/me");
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();

    const handleSessionExpired = () => {
      setUser(null);
      setLoading(false);
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "qc_access_token") {
        void refreshUser();
      }
    };

    window.addEventListener("qc:session-expired", handleSessionExpired);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("qc:session-expired", handleSessionExpired);
      window.removeEventListener("storage", handleStorage);
    };
  }, [refreshUser]);

  const applyAuthResponse = useCallback((res: AuthResponse) => {
    if (res.tokens) {
      setStoredTokens(res.tokens.access_token, res.tokens.refresh_token);
    }
    if (res.user) {
      setUser(res.user);
    }
  }, []);

  const logout = useCallback(async (allDevices = false) => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiClient.post("/auth/logout", { refresh_token: refreshToken, all_devices: allDevices });
    } catch {
      // always clear local tokens on sign-out
    } finally {
      setStoredTokens(null, null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === "admin",
        refreshUser,
        applyAuthResponse,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
