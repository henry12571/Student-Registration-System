import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { AuthUser, StudentProfile } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  student: StudentProfile | null;
  loading: boolean;
  institutionName: string;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  hasPermission: (...perms: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [institutionName, setInstitutionName] = useState(
    'Aurelia University (SSRMS)'
  );
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api.get<{ user: AuthUser; student: StudentProfile | null }>(
        '/auth/me'
      );
      setUser(data.user);
      setStudent(data.student);
      try {
        const settingsRes = await api.get<{
          config: { institutionName: string };
        }>('/admin/settings');
        if (settingsRes?.config?.institutionName) {
          setInstitutionName(settingsRes.config.institutionName);
        }
      } catch {
        // ignore
      }
    } catch {
      setUser(null);
      setStudent(null);
      localStorage.removeItem('ssrms_token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const res = await api.post<{
      token: string;
      user: AuthUser;
      student: StudentProfile | null;
    }>('/auth/login', { email, password });
    localStorage.setItem('ssrms_token', res.token);
    setUser(res.user);
    setStudent(res.student);
  };

  const register = async (payload: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }) => {
    const res = await api.post<{
      token: string;
      user: AuthUser;
      student: StudentProfile | null;
    }>('/auth/register', payload);
    localStorage.setItem('ssrms_token', res.token);
    setUser(res.user);
    setStudent(res.student);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('ssrms_token');
      setUser(null);
      setStudent(null);
    }
  };

  const hasPermission = (...perms: string[]) => {
    if (!user) return false;
    return perms.some((p) => user.permissionCodes.includes(p));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        student,
        loading,
        institutionName,
        login,
        register,
        logout,
        refreshMe,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
