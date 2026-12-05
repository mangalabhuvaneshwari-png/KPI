import React, { createContext, useContext, useEffect, useState } from 'react';

export type UserRole = 'Manager' | 'HR' | 'Team Lead' | 'Employee';

export interface AuthUser {
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

export const ROLE_PRESETS: Record<
  UserRole,
  { name: string; email: string; title: string; defaultRoute: string; description: string }
> = {
  Manager: {
    name: 'Daniel Morgan',
    email: 'manager@aisamrat.com',
    title: 'Project Manager · PMO',
    defaultRoute: '/',
    description: 'View-only access to Executive Dashboard, Projects, 25 KPIs & Reports.',
  },
  HR: {
    name: 'Neha Sharma',
    email: 'hr@aisamrat.com',
    title: 'HR Business Partner',
    defaultRoute: '/role/hr',
    description: 'View-only access to workforce allocations, employee details & reports.',
  },
  'Team Lead': {
    name: 'Ethan Parker',
    email: 'teamlead@aisamrat.com',
    title: 'Engineering Team Lead',
    defaultRoute: '/role/team-lead',
    description: 'Create and manage projects, team members, tasks, milestones & KPIs.',
  },
  Employee: {
    name: 'Marcus Vance',
    email: 'employee@aisamrat.com',
    title: 'Senior Software Engineer',
    defaultRoute: '/role/employee',
    description: 'Create and update projects, assign team members, and manage tasks.',
  },
};

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, role: UserRole) => void;
  logout: () => void;
}

const AUTH_STORAGE_KEY = 'projectkpi_auth_v1';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.role && parsed.email) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [user]);

  const login = (email: string, role: UserRole) => {
    const preset = ROLE_PRESETS[role];
    const cleanEmail = email.trim() || preset.email;
    const derivedName =
      cleanEmail.toLowerCase() === preset.email.toLowerCase()
        ? preset.name
        : cleanEmail
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());

    setUser({
      name: derivedName,
      email: cleanEmail,
      role,
      title: preset.title,
    });
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
