import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpDown, FolderSearch, Search } from 'lucide-react';
import { PriorityBadge, ProjectStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { Priority } from '../types/kpi';
import { getProjectCompletionPct } from '../utils/kpiEngine';

export type ProjectSummaryView = 'all' | 'active' | 'completed' | 'delayed';

interface ProjectListByStatusPageProps {
  view: ProjectSummaryView;
}

const VIEW_META: Record<
  ProjectSummaryView,
  { title: string; subtitle: string; dateColumnLabel: string }
> = {
  all: {
    title: 'All Projects',
    subtitle: 'Complete list of all projects across the portfolio.',
    dateColumnLabel: 'End Date',
  },
  active: {
    title: 'Active Projects',
    subtitle: 'Projects currently in progress and actively tracked.',
    dateColumnLabel: 'Target End Date',
  },
  completed: {
    title: 'Completed Projects',
    subtitle: 'Projects that have finished delivery and reached Completed status.',
    dateColumnLabel: 'Completion Date',
  },
  delayed: {
    title: 'Delayed Projects',
    subtitle: 'Projects currently delayed and requiring schedule recovery.',
    dateColumnLabel: 'Planned Completion',
  },
};

type SortField = 'code' | 'name' | 'endDate' | 'budget' | 'progress';

export const ProjectListByStatusPage: React.FC<ProjectListByStatusPageProps> = ({ view }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { filteredProjects, filteredTasks } = useDashboard();
  const isEmployeeRole = user?.role === 'Employee';

  const [search, setSearch] = useState('');
  const [managerFilter, setManagerFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortField>('code');
  const [sortAsc, setSortAsc] = useState(true);

  const meta = VIEW_META[view];

  const baseProjects = useMemo(() => {
    const scoped =
      isEmployeeRole && user?.name
        ? filteredProjects.filter(
            (p) =>
              p.teamMembers.includes(user.name) ||
              p.manager === user.name ||
              p.teamLeader === user.name ||
              filteredTasks.some((t) => t.projectId === p.id && t.assignedEmployee === user.name)
          )
        : filteredProjects;
    switch (view) {
      case 'active':
        return scoped.filter((p) => p.status === 'In Progress');
      case 'completed':
        return scoped.filter((p) => p.status === 'Completed');
      case 'delayed':
        return scoped.filter((p) => p.status === 'Delayed');
      default:
        return scoped;
    }
  }, [filteredProjects, filteredTasks, view, isEmployeeRole, user?.name]);

  const managers = useMemo(
    () => Array.from(new Set(baseProjects.map((p) => p.manager))).sort(),
    [baseProjects]
  );

  const displayedProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseProjects.filter((p) => {
      if (managerFilter !== 'all' && p.manager !== managerFilter) return false;
      if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.manager.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'endDate':
          cmp = a.endDate.localeCompare(b.endDate);
          break;
        case 'budget':
          cmp = a.budget - b.budget;
          break;
        case 'progress':
          cmp =
            getProjectCompletionPct(a.id, filteredTasks) -
            getProjectCompletionPct(b.id, filteredTasks);
          break;
        default:
          cmp = a.code.localeCompare(b.code, undefined, { numeric: true });
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [baseProjects, search, managerFilter, priorityFilter, sortBy, sortAsc, filteredTasks]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back to Dashboard at start of page */}
      <div>
        <Link to="/" className="btn-secondary inline-flex mb-3">
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-2.5">
          <h1 className="page-title">{meta.title}</h1>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200/70 dark:border-brand-800/60">
            {baseProjects.length}
          </span>
        </div>
        <p className="page-subtitle">{meta.subtitle}</p>
      </div>

      {/* Search, Filters & Sorting */}
      <div className="card-surface p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project ID, name, or manager..."
            className="input-field w-full pl-9"
          />
        </div>

        <select
          aria-label="Filter by manager"
          value={managerFilter}
          onChange={(e) => setManagerFilter(e.target.value)}
          className="input-field"
        >
          <option value="all">All Managers</option>
          {managers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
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

        <select
          aria-label="Sort projects"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortField)}
          className="input-field"
        >
          <option value="code">Sort: Project ID</option>
          <option value="name">Sort: Project Name</option>
          <option value="endDate">Sort: {meta.dateColumnLabel}</option>
          <option value="budget">Sort: Budget</option>
          <option value="progress">Sort: Progress %</option>
        </select>

        <button
          type="button"
          onClick={() => setSortAsc((prev) => !prev)}
          className="btn-secondary px-3 text-xs"
          title="Toggle sort direction"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortAsc ? 'Asc' : 'Desc'}
        </button>
      </div>

      {/* Projects Table */}
      <div className="card-surface overflow-hidden">
        {displayedProjects.length === 0 ? (
          <div className="p-12 text-center">
            <FolderSearch className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              No projects found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              No projects match this category or your current search and filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th
                    className="px-4 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => handleSort('code')}
                  >
                    Project ID
                  </th>
                  <th
                    className="px-4 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => handleSort('name')}
                  >
                    Project Name
                  </th>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th
                    className="px-4 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => handleSort('endDate')}
                  >
                    {meta.dateColumnLabel}
                  </th>
                  <th
                    className="px-4 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => handleSort('budget')}
                  >
                    Budget
                  </th>
                  <th
                    className="px-4 py-3 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => handleSort('progress')}
                  >
                    {view === 'completed' ? 'Final Progress' : view === 'delayed' ? 'Actual Progress' : 'Progress'}
                  </th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">
                    {view === 'delayed' ? 'Delay Status' : 'Project Status'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedProjects.map((p) => {
                  const progress = getProjectCompletionPct(p.id, filteredTasks);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/projects/${p.id}`)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {p.code}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        <Link
                          to={`/projects/${p.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:text-brand-600 dark:hover:text-brand-400"
                        >
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.manager}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {p.startDate}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {p.endDate}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        ₹{p.budget.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                p.status === 'Delayed'
                                  ? 'bg-rose-500'
                                  : p.status === 'Completed'
                                  ? 'bg-emerald-500'
                                  : 'bg-brand-600'
                              }`}
                              style={{ width: `${Math.min(100, progress)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 w-10 text-right">
                            {progress.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={p.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <ProjectStatusBadge status={p.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
