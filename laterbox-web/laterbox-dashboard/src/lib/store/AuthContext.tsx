'use client';
import type { AccountUser, AccountSession } from '../auth/types';
import { getAccessToken } from '../auth/tokens';
import { disableCloudNotifications, suspendCloudNotifications, resumeCloudNotifications } from '../notifications/client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { AuthError } from '@supabase/supabase-js';
import { getLegacySupabaseClient as getSupabaseClient } from '../supabase/client';
import { pendingAccountAccent, applyAccountAccent } from '@/lib/utils/accountAccentSync';
import { clearExtensionStatusCache } from '../extension/dashboard';
import { withAuthTimeout } from '../auth/flow';

export interface AuthContextType {
  user: AccountUser | null;
  session: AccountSession | null;
  isAuthenticated?: boolean;
  getToken: (refresh?: boolean) => Promise<string | null>;
  authError?: string | null;
  retryAuth?: () => void;
  loading: boolean;
  isGuest: boolean;
  userName: string;
  setUserName: (name: string) => void;
  signInWithOtp: (email: string) => Promise<{ error: AuthError | null }>;
  verifyEmailOtp: (
    email: string,
    token: string,
    type?: 'email' | 'signup'
  ) => Promise<{ data?: { user: AccountUser | null; session: AccountSession | null }; error: AuthError | null }>;
  resendSignupOtp: (email: string) => Promise<{ error: AuthError | null }>;
  signInWithPassword: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUpWithPassword: (email: string, password: string) => Promise<{ error: AuthError | null; requiresConfirmation: boolean }>;
  signInWithOAuth: (provider: 'google' | 'apple' | 'github') => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>;
  deleteAccount: () => Promise<{ error: Error | null }>;
  continueAsGuest: () => void;
  exitGuest: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const GUEST_KEY = 'laterbox_guest_mode';
const USER_NAME_KEY = 'laterbox_user_name';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authAttempt, setAuthAttempt] = useState(0);
  const [isGuest, setIsGuest] = useState(false);
  const [userName, setUserNameState] = useState<string>('');

  // The accent is stored on the account's editable Supabase Auth profile.
  // Only visual appearance is read from user_metadata; never use it for access control.
  useEffect(() => {
    const candidate = user?.id ? pendingAccountAccent(user.id) ?? user.user_metadata?.laterbox_accent_hex : null;
    const hex = typeof candidate === 'string' && /^#[0-9a-fA-F]{6}$/.test(candidate)
      ? candidate.toUpperCase()
      : '#E6EDB0';
    applyAccountAccent(hex);
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    // A device may change the accent while this web tab stays open.
    const refreshAppearance = () => {
      if (document.visibilityState !== 'visible') return;
      void getSupabaseClient().auth.getUser().then(({ data, error }) => {
        if (!error && data.user?.id === user.id) {
          setUser(data.user as AccountUser);
        }
      }).catch(() => {});
    };
    window.addEventListener('laterbox-sync-appearance', refreshAppearance);
    window.addEventListener('focus', refreshAppearance);
    document.addEventListener('visibilitychange', refreshAppearance);
    return () => {
      window.removeEventListener('laterbox-sync-appearance', refreshAppearance);
      window.removeEventListener('focus', refreshAppearance);
      document.removeEventListener('visibilitychange', refreshAppearance);
    };
  }, [user?.id]);

  const retryAuth = () => {
    setAuthError(null);
    setLoading(true);
    setAuthAttempt(attempt => attempt + 1);
  };

  useEffect(() => {
    let cancelled = false;
    if (window.location.origin === 'http://localhost:8080') {
      setIsGuest(true);
      setLoading(false);
      return;
    }
    const supabase = getSupabaseClient();

    // Check guest mode from localStorage
    const savedGuest = localStorage.getItem(GUEST_KEY);
    if (savedGuest === 'true') {
      setIsGuest(true);
    }

    // Resolve session initialization even if the configured Supabase server is
    // unreachable. The previous unhandled getSession() rejection could leave
    // every login button disabled with "loading" indefinitely.
    void withAuthTimeout(Promise.resolve().then(() => supabase.auth.getSession()), 10000)
    .then(({ data: { session }, error }) => {
      if (cancelled) return;
      if (error) throw error;
      setAuthError(null);
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsGuest(false);
        localStorage.removeItem(GUEST_KEY);
        const metaName = session.user.user_metadata?.display_name as string;
        if (metaName) {
          setUserNameState(metaName);
          localStorage.setItem(USER_NAME_KEY, metaName);
        } else if (!localStorage.getItem(USER_NAME_KEY)) {
          const derived = session.user.email?.split('@')[0] || '';
          if (derived) setUserNameState(derived);
        }
      }
    })
    .catch(error => {
      if (cancelled) return;
      const details = error instanceof Error ? error.message : 'Unknown connection problem.';
      setAuthError(`Could not initialize authentication. ${details}`);
    })
    .finally(() => {
      if (!cancelled) setLoading(false);
    });

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') resumeCloudNotifications();
      if (session?.user) {
        setAuthError(null);
        setSession(session);
        setUser(session.user);
        setIsGuest(false);
        localStorage.removeItem(GUEST_KEY);
        const metaName = (session.user.user_metadata?.display_name || session.user.user_metadata?.name || session.user.user_metadata?.full_name) as string;
        if (metaName) {
          setUserNameState(metaName);
          localStorage.setItem(USER_NAME_KEY, metaName);
        } else if (!localStorage.getItem(USER_NAME_KEY)) {
          const derived = session.user.email?.split('@')[0] || '';
          if (derived) setUserNameState(derived);
        }
      } else if (event === 'SIGNED_OUT') {
        clearExtensionStatusCache();
        setSession(null);
        setUser(null);
        setIsGuest(true);
        localStorage.setItem(GUEST_KEY, 'true');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [authAttempt]);

  const setUserName = async (name: string) => {
    const trimmed = name.trim();
    setUserNameState(trimmed);
    const supabase = getSupabaseClient();
    if (user?.id) {
      await supabase.auth.updateUser({
        data: { display_name: trimmed || null },
      });
    }
    if (trimmed) {
      localStorage.setItem(USER_NAME_KEY, trimmed);
    } else {
      localStorage.removeItem(USER_NAME_KEY);
    }
  };

  const signInWithOtp = async (email: string) => {
    const supabase = getSupabaseClient();
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.hostname === 'admin.laterbox.dev' ? '/admin' : '/inbox'}` : undefined;

    try {
      const response = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirectTo }),
      });

      if (response.ok) {
        return { error: null };
      }

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fallbackAllowed?: boolean;
      };

      if (response.status === 503 && payload.fallbackAllowed) {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
        });
        return { error };
      }

      return {
        error: {
          name: 'AuthApiError',
          message: payload.error || 'Could not send a sign-in code. Please try again.',
          status: response.status,
        } as AuthError,
      };
    } catch {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
      });
      return { error };
    }
  };

  const verifyEmailOtp = async (email: string, token: string, type: 'email' | 'signup' = 'email') => {
    const supabase = getSupabaseClient();
    let { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type,
    });

    // If verification failed, try alternate OTP verification types (magiclink / signup / email)
    if (error) {
      const fallbacks: Array<'email' | 'magiclink' | 'signup'> =
        type === 'email' ? ['magiclink', 'signup'] : ['email', 'magiclink'];
      for (const fallbackType of fallbacks) {
        const fallbackResult = await supabase.auth.verifyOtp({
          email,
          token,
          type: fallbackType,
        });
        if (!fallbackResult.error) {
          data = fallbackResult.data;
          error = null;
          break;
        }
      }
    }

    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
      setIsGuest(false);
      localStorage.removeItem(GUEST_KEY);
      const metaName = (data.user?.user_metadata?.display_name || data.user?.user_metadata?.name || data.user?.user_metadata?.full_name) as string;
      if (metaName) {
        setUserNameState(metaName);
        localStorage.setItem(USER_NAME_KEY, metaName);
      }
    }
    return { data, error };
  };

  const resendSignupOtp = async (email: string) => {
    const supabase = getSupabaseClient();
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.hostname === 'admin.laterbox.dev' ? '/admin' : '/inbox'}` : undefined;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: redirectTo },
    });
    return { error };
  };

  const signInWithPassword = async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
      setIsGuest(false);
      localStorage.removeItem(GUEST_KEY);
      const metaName = (data.user?.user_metadata?.display_name || data.user?.user_metadata?.name || data.user?.user_metadata?.full_name) as string;
      if (metaName) {
        setUserNameState(metaName);
        localStorage.setItem(USER_NAME_KEY, metaName);
      }
    }
    return { error };
  };

  const signUpWithPassword = async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.hostname === 'admin.laterbox.dev' ? '/admin' : '/inbox'}` : undefined;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectTo },
    });
    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
      setIsGuest(false);
      localStorage.removeItem(GUEST_KEY);
      const metaName = (data.user?.user_metadata?.display_name || data.user?.user_metadata?.name || data.user?.user_metadata?.full_name) as string;
      if (metaName) {
        setUserNameState(metaName);
        localStorage.setItem(USER_NAME_KEY, metaName);
      }
    }
    return { error, requiresConfirmation: !error && data.session === null };
  };

  const signInWithOAuth = async (provider: 'google' | 'apple' | 'github') => {
    const supabase = getSupabaseClient();
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}${window.location.hostname === 'admin.laterbox.dev' ? '/admin' : '/inbox'}` : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    return { error };
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    suspendCloudNotifications(user?.id);
    await disableCloudNotifications().catch(() => {});
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Local sign-out should not throw even if network or server token is rejected
    }
    clearExtensionStatusCache();
    setUser(null);
    setSession(null);
    setIsGuest(true);
    localStorage.setItem(GUEST_KEY, 'true');
  };

  const updatePassword = async (password: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const deleteAccount = async () => {
    try {
      suspendCloudNotifications(user?.id);
      await disableCloudNotifications();
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) throw new Error('Sign in before deleting your account.');
      const response = await fetch('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) throw new Error('Account deletion could not finish. Please retry.');

      // Clear local storage and sign out
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {}

      await supabase.auth.signOut().catch(() => {});
      setUser(null);
      setSession(null);
      setIsGuest(true);
      return { error: null };
    } catch (err: any) {
      return { error: err instanceof Error ? err : new Error(String(err)) };
    }
  };

  const continueAsGuest = () => {
    setIsGuest(true);
    localStorage.setItem(GUEST_KEY, 'true');
  };

  const exitGuest = () => {
    setIsGuest(false);
    localStorage.removeItem(GUEST_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        getToken: getAccessToken,
        authError,
        retryAuth,
        isAuthenticated: Boolean(user),
        loading,
        isGuest,
        userName,
        setUserName,
        signInWithOtp,
        verifyEmailOtp,
        resendSignupOtp,
        signInWithPassword,
        signUpWithPassword,
        signInWithOAuth,
        signOut,
        updatePassword,
        deleteAccount,
        continueAsGuest,
        exitGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
