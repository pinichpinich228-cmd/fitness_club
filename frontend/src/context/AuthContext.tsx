import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { AuthUser, TokenResponse } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = async () => {
    const token = localStorage.getItem('pf_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<AuthUser>('/auth/me');
      setUser(res.data);
    } catch {
      localStorage.removeItem('pf_access_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post<TokenResponse>('/auth/login-json', { email, password });
    localStorage.setItem('pf_access_token', res.data.access_token);
    await fetchMe();
  };

  const logout = () => {
    localStorage.removeItem('pf_access_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
