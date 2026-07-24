import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { login as apiLogin } from '../api';
import { clearSession, getSession, setSession } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(() => getSession());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const persist = useCallback((next) => {
    setSession(next);
    setSessionState(next);
  }, []);

  const login = useCallback(async ({ email, role }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiLogin({ email, role });
      const next = { token: data.token, user: data.user };
      persist(next);
      return next;
    } catch (err) {
      setError(err.message || 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [persist]);

  const logout = useCallback(() => {
    clearSession();
    setSessionState(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      isAuthenticated: Boolean(session?.token),
      loading,
      error,
      login,
      logout,
    }),
    [session, loading, error, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
