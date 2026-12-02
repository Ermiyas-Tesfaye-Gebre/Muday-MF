import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import { setAppLanguage } from '../i18n';

const AuthContext = createContext(null);

export const ADMIN_ROLES = ['REGIONAL_ADMIN', 'FINANCE_ADMIN', 'SUPER_ADMIN'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('muday_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('muday_access_token')));

  const syncUser = useCallback((nextUser, accessToken = null) => {
    if (accessToken) {
      localStorage.setItem('muday_access_token', accessToken);
    }
    if (nextUser) {
      localStorage.setItem('muday_user', JSON.stringify(nextUser));
      setUser(nextUser);
    } else {
      localStorage.removeItem('muday_access_token');
      localStorage.removeItem('muday_user');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('muday_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    apiClient
      .get('/auth/me')
      .then((res) => {
        const fetchedUser = res.data?.data?.user;
        if (fetchedUser) {
          syncUser(fetchedUser);
        }
      })
      .catch(() => {
        syncUser(null);
      })
      .finally(() => setLoading(false));
  }, [syncUser]);

  const login = async (identifier, password) => {
    const res = await apiClient.post('/auth/login', { identifier, password });
    const { user: u, accessToken } = res.data.data;
    syncUser(u, accessToken);
    if (u.preferredLanguage) {
      await setAppLanguage(u.preferredLanguage);
    }
    return u;
  };

  const register = async (payload) => {
    const res = await apiClient.post('/auth/register', payload);
    const { user: u, accessToken } = res.data.data;
    syncUser(u, accessToken);
    return u;
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network error during logout cleanup
    }
    syncUser(null);
  };

  const refreshMe = async () => {
    const res = await apiClient.get('/auth/me');
    const fetchedUser = res.data?.data?.user;
    if (fetchedUser) syncUser(fetchedUser);
    return fetchedUser;
  };

  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin,
        login,
        register,
        logout,
        refreshMe,
        syncUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
