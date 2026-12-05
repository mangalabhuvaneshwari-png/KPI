import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  FileBarChart,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  User,
  X,
} from 'lucide-react';
import { ROLE_PRESETS, useAuth, type UserRole } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { AlertSeverityBadge } from './StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  end?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, alerts, resetDemoData } = useDashboard();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();

  const role: UserRole = user?.role ?? 'Manager';
  const dashboardRoute = ROLE_PRESETS[role].defaultRoute;

  const navGroups: NavGroup[] = [
    {
      heading: 'WORKSPACE',
      items: [
        {
          to: dashboardRoute,
          label: 'Dashboard',
          icon: LayoutDashboard,
          roles: ['Manager', 'HR', 'Team Lead', 'Employee'],
          end: true,
        },
        {
          to: '/projects',
          label: 'Projects',
          icon: FolderKanban,
          roles: ['Manager', 'HR', 'Team Lead', 'Employee'],
        },
      ],
    },
    {
      heading: 'PERFORMANCE',
      items: [
        {
          to: '/kpi-categories',
          label: 'KPI Categories',
          icon: Layers,
          roles: ['Manager', 'HR', 'Team Lead'],
        },
        {
          to: '/reports',
          label: 'Reports',
          icon: FileBarChart,
          roles: ['Manager', 'HR', 'Team Lead'],
        },
      ],
    },
  ];

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0);

  const criticalAndWarningCount = alerts.filter(
    (a) => a.severity === 'Critical' || a.severity === 'Warning'
  ).length;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-600 ${
      isActive
        ? 'bg-[#172B4D] text-white font-semibold shadow-xs dark:bg-brand-600'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#1E293B] dark:hover:text-white font-medium'
    }`;

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-[#1E293B] dark:text-slate-100">
      {/* Brand */}
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-[#DCE3EC] dark:border-slate-800">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-7 h-7 rounded-md bg-[#172B4D] flex items-center justify-center text-white shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          {!collapsed && (
            <span className="font-bold text-[#1E293B] dark:text-white tracking-tight text-sm truncate">
              ProjectKPI
            </span>
          )}
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1 rounded text-slate-400 hover:text-[#1E293B] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-[#1E293B] dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.heading}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                {group.heading}
              </div>
            )}
            <nav className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={linkClass}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && (
                      <span className="flex-1 flex items-center justify-between truncate">
                        <span className="truncate">{item.label}</span>
                        {item.to === '/alerts' && criticalAndWarningCount > 0 && (
                          <span className="px-1.5 py-0.2 text-[10px] font-semibold rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 tabular-nums">
                            {criticalAndWarningCount}
                          </span>
                        )}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F1F4F8] dark:bg-[#0b111b] text-[#1E293B] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[#DCE3EC] dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 transition-all duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-60 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-[#DCE3EC] dark:border-slate-800 h-full z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 bg-white dark:bg-slate-900 border-b border-[#DCE3EC] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Enterprise Portfolio & KPI Workspace
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="hidden sm:inline">{role}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {criticalAndWarningCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-medium flex items-center justify-center tabular-nums">
                    {criticalAndWarningCount > 9 ? '9+' : criticalAndWarningCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Active Alerts ({alerts.length})
                    </span>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/alerts');
                      }}
                      className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {alerts.slice(0, 6).map((a) => (
                      <div key={a.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <AlertSeverityBadge severity={a.severity} />
                          <span className="text-[11px] text-slate-400">{a.category}</span>
                        </div>
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
                          {a.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {a.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-medium">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                    {user?.name ?? 'Alex Morgan'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {role}
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-lg z-40 p-1.5">
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                    <div className="text-xs font-medium text-slate-900 dark:text-white">
                      {user?.name ?? 'Alex Morgan'}
                    </div>
                    <div className="text-[11px] text-slate-500">{user?.title ?? 'PMO Administrator'}</div>
                  </div>
                  <button
                    onClick={() => {
                      resetDemoData();
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Demo Data
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate('/login');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded mt-0.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-5 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
