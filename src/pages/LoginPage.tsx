import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Shield,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { ROLE_PRESETS, useAuth, type UserRole } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';

const ROLE_ICONS: Record<UserRole, React.ReactNode> = {
  Manager: <Briefcase className="w-4 h-4" />,
  HR: <Users className="w-4 h-4" />,
  'Team Lead': <Shield className="w-4 h-4" />,
  Employee: <UserCheck className="w-4 h-4" />,
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { theme, toggleTheme } = useDashboard();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<UserRole>('Manager');
  const [email, setEmail] = useState(ROLE_PRESETS.Manager.email);
  const [password, setPassword] = useState('Demo@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(ROLE_PRESETS[role].email);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    login(email, selectedRole);
    navigate(ROLE_PRESETS[selectedRole].defaultRoute, { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/50 to-slate-100 dark:from-[#0b111b] dark:via-[#0f1b2e] dark:to-[#0b111b] text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center p-4 relative">
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute top-5 right-5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-brand-600" />
        )}
      </button>

      <div className="w-full max-w-md">
        {/* Unified Login Card */}
        <div className="card-surface border-t-4 border-t-brand-600 shadow-sm p-6 sm:p-7 space-y-5">
          {/* Brand Header */}
          <div className="text-center pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="inline-flex items-center justify-center px-3 py-1.5 rounded-md bg-white mb-3">
              <img
                src="/aisamrat-logo.jpg"
                alt="AI SAMRAT Private Limited"
                className="h-16 w-auto object-contain"
              />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
              ProjectKPI Sign In
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Project Management Dashboard · Role-Based Access Portal
            </p>
          </div>

          {/* Role Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Select Role
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ROLE_PRESETS) as UserRole[]).map((role) => {
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleRoleSelect(role)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-blue-50/90 dark:bg-brand-950/70 border-blue-600 dark:border-brand-400 text-brand-700 dark:text-blue-200 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-blue-50/40 dark:hover:bg-slate-800'
                    }`}
                  >
                    {ROLE_ICONS[role]}
                    <span>{role}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              {ROLE_PRESETS[selectedRole].description}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@aisamrat.com"
                  className="input-field w-full pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field w-full pl-9 pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <button type="submit" className="btn-primary w-full h-10 font-semibold">
              Sign In as {selectedRole}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 mt-4">
          Select any role above to preview its dedicated workspace with live portfolio data.
        </p>
      </div>
    </div>
  );
};
