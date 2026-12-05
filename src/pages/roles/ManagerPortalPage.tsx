import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, CheckCircle2, FolderKanban, IndianRupee } from 'lucide-react';
import { PriorityBadge, ProjectStatusBadge } from '../../components/StatusBadge';
import { useDashboard } from '../../context/DashboardContext';
import { getProjectCompletionPct } from '../../utils/kpiEngine';

export const ManagerPortalPage: React.FC = () => {
  const { projects, tasks, overview } = useDashboard();

  const managerSummary = useMemo(() => {
    const map = new Map<
      string,
      { manager: string; total: number; active: number; delayed: number; budget: number; spent: number }
    >();

    projects.forEach((p) => {
      const cur = map.get(p.manager) ?? {
        manager: p.manager,
        total: 0,
        active: 0,
        delayed: 0,
        budget: 0,
        spent: 0,
      };
      cur.total += 1;
      if (p.status === 'In Progress') cur.active += 1;
      if (p.status === 'Delayed') cur.delayed += 1;
      cur.budget += p.budget;
      cur.spent += p.actualCost;
      map.set(p.manager, cur);
    });

    return Array.from(map.values());
  }, [projects]);

  const attentionProjects = useMemo(
    () => projects.filter((p) => p.status === 'Delayed' || p.status === 'On Hold' || p.actualCost > p.budget),
    [projects]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Manager Portal
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Portfolio governance, manager-wise budget accountability, and escalation tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/projects" className="btn-secondary">
            View Projects
          </Link>
          <Link to="/reports" className="btn-primary">
            Generate Reports <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Manager Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Managed Projects
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {overview.totalProjects}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center">
            <FolderKanban className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
        </div>

        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Portfolio Budget
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              ₹{overview.totalBudget.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center">
            <IndianRupee className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Completed Projects
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {overview.completedProjects} / {overview.totalProjects}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          </div>
        </div>
      </div>

      {/* Manager Accountability Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Project Manager Workload & Budget Ownership
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Project Manager</th>
                <th className="px-4 py-3">Projects</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Delayed</th>
                <th className="px-4 py-3">Allocated Budget</th>
                <th className="px-4 py-3">Actual Spending</th>
                <th className="px-4 py-3">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {managerSummary.map((m) => {
                const remaining = m.budget - m.spent;
                return (
                  <tr key={m.manager} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {m.manager}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{m.total}</td>
                    <td className="px-4 py-3 tabular-nums">{m.active}</td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className={m.delayed > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                        {m.delayed}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">₹{m.budget.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 tabular-nums">₹{m.spent.toLocaleString('en-IN')}</td>
                    <td
                      className={`px-4 py-3 font-semibold tabular-nums ${
                        remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ₹{remaining.toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Projects Requiring Manager Attention */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Projects Requiring Attention ({attentionProjects.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {attentionProjects.map((p) => {
            const pct = getProjectCompletionPct(p.id, tasks);
            return (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                      {p.code}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {p.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    PM: {p.manager} · Target End: {p.endDate} · Progress: {pct.toFixed(0)}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={p.priority} />
                  <ProjectStatusBadge status={p.status} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
