import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { getStoredToken, setStoredToken } from '../services/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [githubConnected, setGithubConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const bootstrap = useCallback(async (force = false) => {
    const stored = getStoredToken();
    if (!stored && !force) {
      setUser(null);
      setSettings(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await authService.me();
      setUser(data.user);
      setSettings(data.settings);
      setAiConfigured(Boolean(data.aiConfigured));
      setGithubConnected(Boolean(data.githubConnected));
      setToken(stored);
      // A locally chosen mode is the user's latest explicit choice, so it must
      // survive sign-in. Only fall back to the saved account setting when this
      // browser has never stored a mode.
      let hasLocalMode = false;
      try {
        hasLocalMode = Boolean(localStorage.getItem('cm_theme'));
      } catch (error) {
        hasLocalMode = false;
      }
      if (!hasLocalMode && data.settings?.theme) setTheme(data.settings.theme);
      return data;
    } catch (error) {
      setStoredToken(null);
      setUser(null);
      setSettings(null);
      setToken(null);
      if (force) throw error;
      return null;
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setSettings(null);
      setToken(null);
      setAiConfigured(false);
      setGithubConnected(false);
    };
    window.addEventListener('codemind:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('codemind:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(
    async (email, password, options = {}) => {
      const rememberMe = options.rememberMe !== false;
      const data = await authService.login({ email, password, rememberMe });
      setStoredToken(data.token, rememberMe);
      setToken(data.token);
      setUser(data.user);
      setSettings(null);
      setAiConfigured(false);
      setGithubConnected(false);
      setLoading(false);
      return data;
    },
    [bootstrap]
  );

  const register = useCallback(
    async (payload) => {
      const data = await authService.register(payload);
      setStoredToken(data.token, true);
      setToken(data.token);
      setUser(data.user);
      setSettings(null);
      setAiConfigured(false);
      setGithubConnected(false);
      setLoading(false);
      return data;
    },
    [bootstrap]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch (error) {
      // Logging out locally is still correct when the server token expired.
    } finally {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      setSettings(null);
      setAiConfigured(false);
      setGithubConnected(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      settings,
      aiConfigured,
      githubConnected,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refresh: bootstrap
    }),
    [token, user, settings, aiConfigured, githubConnected, loading, login, register, logout, bootstrap]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
