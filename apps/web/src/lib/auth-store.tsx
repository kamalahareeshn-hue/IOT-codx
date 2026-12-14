'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearStoredAccessToken,
  fetchCurrentUserApi,
  getStoredAccessToken,
  loginUserApi,
  logoutUserApi,
  registerUserApi,
  setStoredAccessToken,
  updateProfileApi,
} from '@/lib/mongo-api-client';
import type { UserProfile } from '@/types/ide';

export interface AuthenticatedUserSession {
  id: string;
  email: string;
  name: string;
}

interface AuthResult {
  ok: boolean;
  message: string;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  token: string | null;
  user: AuthenticatedUserSession | null;
  profile: UserProfile | null;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
  }) => Promise<AuthResult>;
  signIn: (params: { email: string; password: string }) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updateProfile: (patch: Partial<Omit<UserProfile, 'id' | 'email'>>) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = true;
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthenticatedUserSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let active = true;
    const savedToken = getStoredAccessToken();
    if (!savedToken) {
      setLoading(false);
      return;
    }

    fetchCurrentUserApi(savedToken)
      .then((me) => {
        if (!active) return;
        if (me) {
          setToken(savedToken);
          setUser({ id: me.id, email: me.email, name: me.displayName });
          setProfile(me);
        } else {
          clearStoredAccessToken();
          setToken(null);
          setUser(null);
          setProfile(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(
    async ({
      email,
      password,
      displayName,
      username,
    }: {
      email: string;
      password: string;
      displayName: string;
      username: string;
    }): Promise<AuthResult> => {
      const res = await registerUserApi({
        name: displayName,
        email,
        password,
        username,
      });
      if (!res.ok || !res.token || !res.profile) {
        return { ok: false, message: res.message };
      }

      setStoredAccessToken(res.token);
      setToken(res.token);
      setUser({
        id: res.profile.id,
        email: res.profile.email,
        name: res.profile.displayName,
      });
      setProfile(res.profile);
      return { ok: true, message: res.message };
    },
    []
  );

  const signIn = useCallback(
    async ({ email, password }: { email: string; password: string }): Promise<AuthResult> => {
      const res = await loginUserApi({ email, password });
      if (!res.ok || !res.token || !res.profile) {
        return { ok: false, message: res.message };
      }

      setStoredAccessToken(res.token);
      setToken(res.token);
      setUser({
        id: res.profile.id,
        email: res.profile.email,
        name: res.profile.displayName,
      });
      setProfile(res.profile);
      return { ok: true, message: res.message };
    },
    []
  );

  const signOut = useCallback(async () => {
    const currentToken = token;
    clearStoredAccessToken();
    setToken(null);
    setUser(null);
    setProfile(null);
    await logoutUserApi(currentToken);
  }, [token]);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const cleaned = email.trim();
    if (!cleaned) {
      return { ok: false, message: 'Enter your registered email address.' };
    }
    return {
      ok: false,
      message:
        'Automated email reset is disabled in local MongoDB mode (no SMTP mail server configured). Sign in with your registered password or create a new account.',
    };
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Omit<UserProfile, 'id' | 'email'>>): Promise<AuthResult> => {
      if (!token || !user) {
        return { ok: false, message: 'Sign in first to update your MongoDB profile.' };
      }
      const res = await updateProfileApi(token, patch);
      if (res.ok && res.profile) {
        setProfile(res.profile);
        setUser({ id: res.profile.id, email: res.profile.email, name: res.profile.displayName });
      }
      return { ok: res.ok, message: res.message };
    },
    [token, user]
  );

  return (
    <AuthContext.Provider
      value={{
        configured,
        loading,
        token,
        user,
        profile,
        signUp,
        signIn,
        signOut,
        requestPasswordReset,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
