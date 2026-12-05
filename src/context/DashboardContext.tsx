import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_ALERT_THRESHOLDS,
  DEFAULT_KPI_CONFIGS,
  SEED_PROJECTS,
  SEED_TASKS,
} from '../data/seedData';
import type {
  AlertItem,
  AlertThresholds,
  FilterState,
  KPIComputed,
  KPIConfig,
  OverviewSummary,
  Project,
  ReportingPeriod,
  Task,
} from '../types/kpi';
import {
  computeAllKPIs,
  computeOverviewSummary,
  generateAlerts,
  getFilteredData,
} from '../utils/kpiEngine';

interface DashboardContextValue {
  projects: Project[];
  tasks: Task[];
  kpiConfigs: KPIConfig[];
  alertThresholds: AlertThresholds;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  // Computed
  filteredProjects: Project[];
  filteredTasks: Task[];
  overview: OverviewSummary;
  allKPIs: KPIComputed[];
  filteredKPIs: KPIComputed[];
  alerts: AlertItem[];
  managers: string[];
  // Mutations
  addProject: (project: Omit<Project, 'id'>) => void;
  updateProject: (project: Project) => void;
  deleteProject: (id: string) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  updateKPIConfig: (id: number, target: number, reportingPeriod: ReportingPeriod) => void;
  updateAlertThresholds: (thresholds: AlertThresholds) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'pulsekpi_state_v2';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  projectId: 'all',
  manager: 'all',
  category: 'all',
  kpiStatus: 'all',
};

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

export const DashboardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.projects)) {
          return parsed.projects.map((p: Project) => ({
            ...p,
            code: p.code.replace(/^PRJ-10(\d+)$/, 'P$1'),
          }));
        }
      }
    } catch {
      // fallback
    }
    return SEED_PROJECTS;
  });

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.tasks)) return parsed.tasks;
      }
    } catch {
      // fallback
    }
    return SEED_TASKS;
  });

  const [kpiConfigs, setKpiConfigs] = useState<KPIConfig[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.kpiConfigs)) return parsed.kpiConfigs;
      }
    } catch {
      // fallback
    }
    return DEFAULT_KPI_CONFIGS;
  });

  const [alertThresholds, setAlertThresholds] = useState<AlertThresholds>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.alertThresholds) return parsed.alertThresholds;
      }
    } catch {
      // fallback
    }
    return DEFAULT_ALERT_THRESHOLDS;
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('pulsekpi_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ projects, tasks, kpiConfigs, alertThresholds })
      );
    } catch {
      // ignore quota errors
    }
  }, [projects, tasks, kpiConfigs, alertThresholds]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('pulsekpi_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const managers = useMemo(
    () => Array.from(new Set(projects.map((p) => p.manager))).sort(),
    [projects]
  );

  const { filteredProjects, filteredTasks } = useMemo(
    () => getFilteredData(projects, tasks, filters),
    [projects, tasks, filters]
  );

  const overview = useMemo(
    () => computeOverviewSummary(filteredProjects, filteredTasks),
    [filteredProjects, filteredTasks]
  );

  const allKPIs = useMemo(
    () => computeAllKPIs(filteredProjects, filteredTasks, kpiConfigs),
    [filteredProjects, filteredTasks, kpiConfigs]
  );

  const filteredKPIs = useMemo(() => {
    return allKPIs.filter((k) => {
      if (filters.category !== 'all' && k.category !== filters.category) return false;
      if (filters.kpiStatus !== 'all' && k.status !== filters.kpiStatus) return false;
      return true;
    });
  }, [allKPIs, filters.category, filters.kpiStatus]);

  const alerts = useMemo(
    () => generateAlerts(projects, tasks, allKPIs, alertThresholds),
    [projects, tasks, allKPIs, alertThresholds]
  );

  const addProject = (proj: Omit<Project, 'id'>) => {
    const id = `proj-${Date.now()}`;
    setProjects((prev) => [{ ...proj, id }, ...prev]);
  };

  const updateProject = (updated: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const deleteProject = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setTasks((prev) => prev.filter((t) => t.projectId !== id));
  };

  const addTask = (task: Omit<Task, 'id'>) => {
    const id = `t-${Date.now()}`;
    setTasks((prev) => [{ ...task, id }, ...prev]);
  };

  const updateTask = (updated: Task) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const updateKPIConfig = (
    id: number,
    target: number,
    reportingPeriod: ReportingPeriod
  ) => {
    setKpiConfigs((prev) =>
      prev.map((c) => (c.id === id ? { ...c, target, reportingPeriod } : c))
    );
  };

  const updateAlertThresholds = (thresholds: AlertThresholds) => {
    setAlertThresholds(thresholds);
  };

  const resetDemoData = () => {
    setProjects(SEED_PROJECTS);
    setTasks(SEED_TASKS);
    setKpiConfigs(DEFAULT_KPI_CONFIGS);
    setAlertThresholds(DEFAULT_ALERT_THRESHOLDS);
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <DashboardContext.Provider
      value={{
        projects,
        tasks,
        kpiConfigs,
        alertThresholds,
        filters,
        setFilters,
        resetFilters,
        theme,
        toggleTheme,
        filteredProjects,
        filteredTasks,
        overview,
        allKPIs,
        filteredKPIs,
        alerts,
        managers,
        addProject,
        updateProject,
        deleteProject,
        addTask,
        updateTask,
        deleteTask,
        updateKPIConfig,
        updateAlertThresholds,
        resetDemoData,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
};

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider');
  return ctx;
}
