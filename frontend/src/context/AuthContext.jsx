import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import api from '@/lib/api';
import { logger } from '@/lib/logger';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // True while we're verifying the stored token on first load
  const [bootstrapping, setBootstrapping] = useState(() => !!localStorage.getItem('token'));

  // ── Token verification on mount ─────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setBootstrapping(false); return; }
    api.get('/auth/me')
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
      })
      .finally(() => setBootstrapping(false));
  }, []); // run once

  const login = useCallback(async (email, password) => {
    setLoading(true); setError(null);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed.';
      setError(msg); throw new Error(msg);
    } finally { setLoading(false); }
  }, []);

  /**
   * Sign in / sign up with Google (ID-token flow via @react-oauth/google GoogleLogin button).
   * @param {string} credential  – the Google ID token
   */
  const googleLogin = useCallback(async (credential) => {
    setLoading(true); setError(null);
    try {
      const { data } = await api.post('/auth/google', { credential });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Google sign-in failed.';
      setError(msg); throw new Error(msg);
    } finally { setLoading(false); }
  }, []);

  /**
   * Sign in / sign up with Google (implicit/access-token flow via useGoogleLogin).
   * The caller fetches userInfo first, then passes both the access_token and
   * profile fields here. This method:
   *   1. Sends everything to /auth/google-token
   *   2. Stores the JWT         ← fixes the "stay on login" bug
   *   3. Sets React user state  ← this is what PrivateRoute reads
   *
   * @param {{ access_token, googleId, email, name, avatar }} params
   */
  const googleLoginWithToken = useCallback(async ({ access_token, googleId, email, name, avatar }) => {
    setLoading(true); setError(null);
    try {
      logger.info('AuthContext googleLoginWithToken: posting to /auth/google-token', { email })
      const { data } = await api.post('/auth/google-token', { access_token, googleId, email, name, avatar });
      logger.info('AuthContext googleLoginWithToken: backend response', { success: data.success, userId: data.user?.id })
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      logger.info('AuthContext googleLoginWithToken: setUser called', { email: data.user?.email })
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Google sign-in failed.';
      logger.error('AuthContext googleLoginWithToken: error', { message: msg, status: err.response?.status })
      setError(msg); throw new Error(msg);
    } finally { setLoading(false); }
  }, []);

  const register = useCallback(async (name, email, password) => {
    setLoading(true); setError(null);
    try {
      const { data } = await api.post('/auth/register', { name, email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed.';
      setError(msg); throw new Error(msg);
    } finally { setLoading(false); }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  }, []);

  const sendOtp = useCallback(async (email, name) => {
    const { data } = await api.post('/otp/send', { email, name });
    return data;
  }, []);

  const verifyOtp = useCallback(async (email, code) => {
    const { data } = await api.post('/otp/verify', { email, code });
    return data;
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.delete('/auth/me');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('raagra_onboarding_done');
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates) => {
    const { data } = await api.put('/auth/me', updates);
    const updated = data.user;
    localStorage.setItem('user', JSON.stringify(updated));
    setUser(updated);
    return updated;
  }, []);

  // ── Google Classroom helpers ─────────────────────────────────────────────
  const connectGcr = useCallback(async (access_token) => {
    const { data } = await api.post('/gcr/connect', { access_token });
    return data;
  }, []);

  const disconnectGcr = useCallback(async () => {
    const { data } = await api.delete('/gcr/connect');
    return data;
  }, []);

  const getGcrStatus = useCallback(async () => {
    const { data } = await api.get('/gcr/status');
    return data; // { success, connected }
  }, []);
  // ────────────────────────────────────────────────────────────────────────

  const value = useMemo(() => ({
    user, bootstrapping,
    login, googleLogin, googleLoginWithToken, register, logout, updateProfile,
    sendOtp, verifyOtp, deleteAccount,
    connectGcr, disconnectGcr, getGcrStatus,
  }), [user, bootstrapping, login, googleLogin, googleLoginWithToken, register, logout, updateProfile,
      sendOtp, verifyOtp, deleteAccount, connectGcr, disconnectGcr, getGcrStatus]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
