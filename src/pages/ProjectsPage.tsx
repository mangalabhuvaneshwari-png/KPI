import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../api/client';
import {
  KPIStatusBadge,
  PriorityBadge,
  ProjectStatusBadge,
} from '../components/StatusBadge';
import { ROLE_PRESETS, useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { Priority, Project, ProjectStatus } from '../types/kpi';
import { computeAllKPIs, getProjectCompletionPct } from '../utils/kpiEngine';

interface EmployeeOption {
  id: string;
  name: string;
  role: string;
  designation: string;
}

const ROLE_DESIGNATION_MAP: Record<string, string> = {
  COMPANY_ADMIN: 'Company Admin',
  PMO: 'PMO',
  PROJECT_MANAGER: 'Project Manager',
  TEAM_LEADER: 'Team Leader',
  DEVELOPER: 'Developer',
  EXECUTIVE: 'Executive',
};

function formatEmployeeLabel(opt: EmployeeOption): string {
  return `${opt.name} – ${opt.id} – ${opt.designation}`;
}

const SearchableEmployeeDropdown: React.FC<{
  label: string;
  options: EmployeeOption[];
  multiple?: boolean;
  value?: string;
  values?: string[];
  placeholder?: string;
  required?: boolean;
  onChangeSingle?: (name: string) => void;
  onChangeMultiple?: (names: string[]) => void;
}> = ({
  label,
  options,
  multiple = false,
  value = '',
  values = [],
  placeholder = 'Select...',
  required = false,
  onChangeSingle,
  onChangeMultiple,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const optionByName = useMemo(
    () => new Map(options.map((opt) => [opt.name, opt])),
    [options]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q) ||
        opt.designation.toLowerCase().includes(q)
    );
  }, [options, query]);

  const toggleMulti = (name: string) => {
    if (!onChangeMultiple) return;
    if (values.includes(name)) {
      onChangeMultiple(values.filter((v) => v !== name));
    } else {
      onChangeMultiple(Array.from(new Set([...values, name])));
    }
  };

  const selectedSingleOpt = value ? optionByName.get(value) : undefined;
  const displayButtonText = multiple
    ? values.length > 0
      ? `${values.length} selected`
      : placeholder
    : selectedSingleOpt
      ? formatEmployeeLabel(selectedSingleOpt)
      : value || placeholder;

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-medium mb-1">{label}</label>
      {required && !multiple && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[38px] px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate text-slate-800 dark:text-slate-100">
          {displayButtonText}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {multiple && values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {values.map((member) => {
            const opt = optionByName.get(member);
            return (
              <span
                key={member}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
              >
                <span>{opt ? `${opt.name} (${opt.id})` : member}</span>
                <button
                  type="button"
                  onClick={() => toggleMulti(member)}
                  className="text-slate-400 hover:text-red-600"
                  aria-label={`Remove ${member}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, ID, or designation..."
              className="input-field w-full h-8 text-xs"
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {filteredOptions.map((opt) => {
              const selected = multiple ? values.includes(opt.name) : value === opt.name;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (multiple) {
                      toggleMulti(opt.name);
                    } else {
                      onChangeSingle?.(opt.name);
                      setOpen(false);
                    }
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 ${
                    selected ? 'bg-blue-50/60 dark:bg-brand-950/40 font-medium text-brand-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span className="truncate">{formatEmployeeLabel(opt)}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
            {filteredOptions.length === 0 && (
              <div className="px-3 py-3 text-xs text-slate-400 text-center">No matching employees</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const EMPTY_PROJECT: Omit<Project, 'id'> = {
  code: 'P7',
  name: '',
  description: '',
  manager: 'Daniel Morgan',
  teamLeader: 'Ethan Parker',
  teamMembers: ['Marcus Vance', 'Oliver James'],
  startDate: '2026-11-01',
  endDate: '2027-03-31',
  priority: 'Medium',
  status: 'Not Started',
  budget: 150000,
  plannedCost: 50000,
  actualCost: 0,
  plannedValue: 50000,
  earnedValue: 0,
  financialBenefits: 250000,
  milestonesTotal: 6,
  milestonesCompleted: 0,
  availableHours: 1200,
  overtimeHours: 0,
  employeesAvg: 5,
  employeesLeft: 0,
  storyPointsCompleted: 0,
  softwareSizeKloc: 15,
  defectsTotal: 0,
  defectsFixed: 0,
  defectResolutionHours: 0,
  itemsTested: 0,
  itemsPassedFirstTime: 0,
  reworkHours: 0,
  testCasesExecuted: 0,
  testCasesPassed: 0,
  csatResponses: 0,
  csatSatisfied: 0,
  npsPromotersPct: 60,
  npsDetractorsPct: 10,
  requirementsTotal: 25,
  requirementsCompleted: 0,
  deliveredSuccessfully: false,
};

export const ProjectsPage: React.FC = () => {
  const { user } = useAuth();
  const { projects, tasks, kpiConfigs, addProject, updateProject, deleteProject } =
    useDashboard();
  const isEmployeeRole = user?.role === 'Employee';
  const canManageProjects = user?.role === 'Team Lead' || user?.role === 'Employee';

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<'code' | 'name' | 'startDate' | 'endDate' | 'completion' | 'priority'>('code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formState, setFormState] = useState<Omit<Project, 'id'>>(EMPTY_PROJECT);
  const [apiEmployees, setApiEmployees] = useState<EmployeeOption[]>([]);
  const [viewingProject, setViewingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  useEffect(() => {
    let active = true;
    apiClient.users
      .list()
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const uniqueById = new Map<string, EmployeeOption>();
        rows.forEach((u, idx) => {
          if (!uniqueById.has(u.id)) {
            uniqueById.set(u.id, {
              id: u.id.length > 8 ? `EMP${String(idx + 1).padStart(3, '0')}` : u.id,
              name: u.name,
              role: u.role,
              designation: u.title?.trim() || ROLE_DESIGNATION_MAP[u.role] || 'Employee',
            });
          }
        });
        setApiEmployees(Array.from(uniqueById.values()));
      })
      .catch(() => {
        // Backend unavailable in standalone mode; fallback uses existing workspace records
      });
    return () => {
      active = false;
    };
  }, []);

  const allEmployees = useMemo(() => {
    if (apiEmployees.length > 0) return apiEmployees;

    const byName = new Map<string, EmployeeOption>();
    const addOpt = (name: string, role: string) => {
      const clean = name.trim();
      if (!clean) return;
      const existing = byName.get(clean);
      if (!existing) {
        const nextId = `EMP${String(byName.size + 1).padStart(3, '0')}`;
        byName.set(clean, {
          id: nextId,
          name: clean,
          role,
          designation: ROLE_DESIGNATION_MAP[role] || 'Developer',
        });
      } else if (role === 'PROJECT_MANAGER' && existing.role !== 'PROJECT_MANAGER') {
        existing.role = 'PROJECT_MANAGER';
        existing.designation = 'Project Manager';
      } else if (role === 'TEAM_LEADER' && existing.role === 'DEVELOPER') {
        existing.role = 'TEAM_LEADER';
        existing.designation = 'Team Leader';
      }
    };

    addOpt(ROLE_PRESETS.Manager.name, 'PROJECT_MANAGER');
    addOpt(ROLE_PRESETS['Team Lead'].name, 'TEAM_LEADER');
    addOpt(ROLE_PRESETS.Employee.name, 'DEVELOPER');
    projects.forEach((p) => {
      addOpt(p.manager, 'PROJECT_MANAGER');
      if (p.teamLeader) addOpt(p.teamLeader, 'TEAM_LEADER');
      p.teamMembers.forEach((m) => addOpt(m, 'DEVELOPER'));
    });
    tasks.forEach((t) => addOpt(t.assignedEmployee, 'DEVELOPER'));

    return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [apiEmployees, projects, tasks]);

  const { managerOptions, teamLeadOptions, memberOptions } = useMemo(() => {
    const eligibleManagers = allEmployees.filter((e) => e.role === 'PROJECT_MANAGER');
    const eligibleLeads = allEmployees.filter((e) => e.role === 'TEAM_LEADER');
    const eligibleMembers = allEmployees.filter((e) => e.role === 'DEVELOPER');

    return {
      managerOptions: eligibleManagers,
      teamLeadOptions: eligibleLeads,
      memberOptions: eligibleMembers,
    };
  }, [allEmployees]);

  const toggleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const priorityRank: Record<Priority, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    const list = projects.filter((p) => {
      if (isEmployeeRole && user?.name) {
        const assignedToProject =
          p.teamMembers.includes(user.name) ||
          p.manager === user.name ||
          p.teamLeader === user.name ||
          tasks.some((t) => t.projectId === p.id && t.assignedEmployee === user.name);
        if (!assignedToProject) return false;
      }
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.manager.toLowerCase().includes(q) ||
          (!isEmployeeRole && p.teamMembers.some((m) => m.toLowerCase().includes(q)))
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'code') cmp = a.code.localeCompare(b.code);
      else if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'startDate') cmp = a.startDate.localeCompare(b.startDate);
      else if (sortBy === 'endDate') cmp = a.endDate.localeCompare(b.endDate);
      else if (sortBy === 'priority') cmp = priorityRank[a.priority] - priorityRank[b.priority];
      else if (sortBy === 'completion') {
        cmp = getProjectCompletionPct(a.id, tasks) - getProjectCompletionPct(b.id, tasks);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [projects, tasks, search, statusFilter, priorityFilter, sortBy, sortDir, isEmployeeRole, user?.name]);

  const openCreateModal = () => {
    setEditingProject(null);
    const nextNum = projects.length + 1;
    const base = { ...EMPTY_PROJECT, code: `P${nextNum}` };
    setFormState(base);
    setModalOpen(true);
  };

  const openEditModal = (proj: Project) => {
    setEditingProject(proj);
    const { id: _id, ...rest } = proj;
    setFormState(rest);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<Project, 'id'> = {
      ...formState,
      teamMembers: formState.teamMembers,
    };
    if (editingProject) {
      updateProject({ ...payload, id: editingProject.id });
    } else {
      addProject(payload);
    }
    setModalOpen(false);
  };

  const viewingKPIs = useMemo(() => {
    if (!viewingProject) return [];
    const projTasks = tasks.filter((t) => t.projectId === viewingProject.id);
    return computeAllKPIs([viewingProject], projTasks, kpiConfigs);
  }, [viewingProject, tasks, kpiConfigs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">
            {isEmployeeRole
              ? 'Your assigned projects and personal task progress.'
              : 'Portfolio projects, budgets, timelines, and project-level KPIs.'}
          </p>
        </div>
        {canManageProjects && (
          <button onClick={openCreateModal} className="btn-primary">
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card-surface p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name, ID, manager, or member..."
            className="input-field w-full pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | 'all')}
          className="input-field"
        >
          <option value="all">All Statuses</option>
          <option value="Not Started">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="On Hold">On Hold</option>
          <option value="Completed">Completed</option>
          <option value="Delayed">Delayed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as Priority | 'all')}
          className="input-field"
        >
          <option value="all">All Priorities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {/* Projects Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">
                  <button type="button" onClick={() => toggleSort('code')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Project ID <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">
                  <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Project Name <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">Project Manager</th>
                <th className="py-2.5 px-4">Team Members</th>
                <th className="py-2.5 px-4">
                  <button type="button" onClick={() => toggleSort('startDate')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Start Date <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">
                  <button type="button" onClick={() => toggleSort('endDate')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Target End Date <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">Project Status</th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => toggleSort('completion')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Completion % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">
                  <button type="button" onClick={() => toggleSort('priority')} className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200">
                    Priority <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.map((proj) => {
                const compPct = getProjectCompletionPct(proj.id, tasks);
                return (
                  <tr
                    key={proj.id}
                    onClick={() => navigate(`/projects/${proj.id}`)}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {proj.code}
                    </td>
                    <td className="py-2.5 px-4">
                      <Link
                        to={`/projects/${proj.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {proj.name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {proj.manager}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {isEmployeeRole ? (
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {user?.name}
                        </span>
                      ) : (
                        <>
                          <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                            {proj.teamMembers.length}
                          </span>{' '}
                          <span className="text-slate-400">
                            ({proj.teamMembers.slice(0, 2).join(', ')}
                            {proj.teamMembers.length > 2 ? ` +${proj.teamMembers.length - 2}` : ''})
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {proj.startDate}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {proj.endDate}
                    </td>
                    <td className="py-2.5 px-4">
                      <ProjectStatusBadge status={proj.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium text-slate-800 dark:text-slate-200">
                      {compPct.toFixed(0)}%
                    </td>
                    <td className="py-2.5 px-4">
                      <PriorityBadge priority={proj.priority} />
                    </td>
                    <td
                      className="py-2.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/projects/${proj.id}`}
                          className="btn-secondary h-7 px-2.5 text-xs"
                        >
                          View Project
                        </Link>
                        <button
                          onClick={() => setViewingProject(proj)}
                          className="p-1.5 rounded text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="KPI Scorecard"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canManageProjects && (
                          <>
                            <button
                              onClick={() => openEditModal(proj)}
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit Project"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(proj)}
                              className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Delete Project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No projects found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <h3 className="text-lg font-bold">
                {editingProject ? 'Edit Project' : 'Add New Project'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Project Code</label>
                  <input
                    required
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Project Name</label>
                  <input
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="e.g., Next-Gen Billing Platform"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SearchableEmployeeDropdown
                  label="Project Manager"
                  options={managerOptions}
                  value={formState.manager}
                  placeholder="Select Project Manager"
                  required
                  onChangeSingle={(name) =>
                    setFormState((prev) => ({
                      ...prev,
                      manager: name,
                      teamLeader: prev.teamLeader === name ? '' : prev.teamLeader,
                      teamMembers: prev.teamMembers.filter((m) => m !== name),
                    }))
                  }
                />
                <SearchableEmployeeDropdown
                  label="Team Leader"
                  options={teamLeadOptions}
                  value={formState.teamLeader ?? ''}
                  placeholder="Select Team Leader"
                  onChangeSingle={(name) =>
                    setFormState((prev) => ({
                      ...prev,
                      teamLeader: name,
                      teamMembers: prev.teamMembers.filter((m) => m !== name),
                    }))
                  }
                />
                <SearchableEmployeeDropdown
                  label="Team Members"
                  options={memberOptions}
                  multiple
                  values={formState.teamMembers.filter(
                    (m) => m !== formState.manager && m !== (formState.teamLeader ?? '')
                  )}
                  placeholder="Select team members"
                  onChangeMultiple={(names) =>
                    setFormState((prev) => ({
                      ...prev,
                      teamMembers: Array.from(new Set(names)).filter(
                        (m) => m !== prev.manager && m !== (prev.teamLeader ?? '')
                      ),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={formState.startDate}
                    onChange={(e) => setFormState({ ...formState, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={formState.endDate}
                    onChange={(e) => setFormState({ ...formState, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Priority</label>
                  <select
                    value={formState.priority}
                    onChange={(e) =>
                      setFormState({ ...formState, priority: e.target.value as Priority })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Status</label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value as ProjectStatus })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                    <option value="Delayed">Delayed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Budget (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.budget}
                    onChange={(e) => setFormState({ ...formState, budget: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Actual Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.actualCost}
                    onChange={(e) =>
                      setFormState({ ...formState, actualCost: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Earned Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.earnedValue}
                    onChange={(e) =>
                      setFormState({ ...formState, earnedValue: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Planned Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.plannedValue}
                    onChange={(e) =>
                      setFormState({ ...formState, plannedValue: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-brand-600 hover:bg-brand-700 text-white"
                >
                  {editingProject ? 'Update Project' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Project Details & KPIs Modal */}
      {viewingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div>
                <span className="text-xs font-semibold text-brand-600">{viewingProject.code}</span>
                <h3 className="text-lg font-bold">{viewingProject.name} — KPI Scorecard</h3>
              </div>
              <button
                onClick={() => setViewingProject(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <ProjectStatusBadge status={viewingProject.status} />
                <PriorityBadge priority={viewingProject.priority} />
                <span>Manager: <strong>{viewingProject.manager}</strong></span>
                <span>Timeline: {viewingProject.startDate} → {viewingProject.endDate}</span>
                <span>Team: {viewingProject.teamMembers.join(', ')}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {viewingKPIs.map((k) => (
                  <div
                    key={k.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-400">#{k.id}</span>
                      <KPIStatusBadge status={k.status} />
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1">
                      {k.name}
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {k.formattedValue}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Delete Project?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Are you sure you want to delete <strong>{deleteTarget.name}</strong> ({deleteTarget.code})?
              All tasks linked to this project will also be removed.
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteProject(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
