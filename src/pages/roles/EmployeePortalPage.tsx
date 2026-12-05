import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, ListChecks, UserCheck } from 'lucide-react';
import { PriorityBadge, ProjectStatusBadge, TaskStatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../context/DashboardContext';
import type { Task } from '../../types/kpi';

export const EmployeePortalPage: React.FC = () => {
  const { user } = useAuth();
  const { projects, tasks, updateTask } = useDashboard();
  const isEmployeeRole = user?.role === 'Employee';

  const employees = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.assignedEmployee))).sort(),
    [tasks]
  );

  const defaultEmployee = useMemo(() => {
    if (isEmployeeRole && user?.name) return user.name;
    if (user && employees.includes(user.name)) return user.name;
    return employees[0] ?? 'all';
  }, [isEmployeeRole, user, employees]);

  const [selectedEmployee, setSelectedEmployee] = useState<string>(defaultEmployee);
  const activeEmployee = isEmployeeRole ? (user?.name ?? '') : selectedEmployee;

  const myProjects = useMemo(() => {
    if (!isEmployeeRole && activeEmployee === 'all') return projects;
    return projects.filter(
      (p) =>
        p.teamMembers.includes(activeEmployee) ||
        p.manager === activeEmployee ||
        p.teamLeader === activeEmployee ||
        tasks.some((t) => t.projectId === p.id && t.assignedEmployee === activeEmployee)
    );
  }, [projects, tasks, isEmployeeRole, activeEmployee]);

  const projectMap = useMemo(() => new Map(myProjects.map((p) => [p.id, p])), [myProjects]);

  const myTasks = useMemo(
    () =>
      !isEmployeeRole && activeEmployee === 'all'
        ? tasks
        : tasks.filter((t) => t.assignedEmployee === activeEmployee),
    [tasks, isEmployeeRole, activeEmployee]
  );

  const stats = useMemo(() => {
    const completed = myTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = myTasks.filter((t) => t.status === 'In Progress').length;
    const totalHours = myTasks.reduce((s, t) => s + t.actualHours, 0);
    return { total: myTasks.length, completed, inProgress, totalHours };
  }, [myTasks]);

  const toggleComplete = (t: Task) => {
    const nextStatus = t.status === 'Completed' ? 'In Progress' : 'Completed';
    updateTask({
      ...t,
      status: nextStatus,
      completionDate:
        nextStatus === 'Completed' ? new Date().toISOString().slice(0, 10) : '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Employee Workspace
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Personal task assignments, working hours, and completion tracking.
          </p>
        </div>

        {isEmployeeRole ? (
          <div className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200">
            {user?.name}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Employee:
            </label>
            <select
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
              className="input-field"
            >
              <option value="all">All Employees</option>
              {employees.map((emp) => (
                <option key={emp} value={emp}>
                  {emp}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* My Projects */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="section-title">My Projects ({myProjects.length})</h3>
          <Link to="/projects" className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Project Name</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Target End Date</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {myProjects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono text-slate-500">{p.code}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">{p.name}</td>
                  <td className="px-4 py-2.5"><ProjectStatusBadge status={p.status} /></td>
                  <td className="px-4 py-2.5 tabular-nums text-slate-500">{p.endDate}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Link to={`/projects/${p.id}`} className="btn-secondary h-7 px-2.5 text-xs">
                      Open Project
                    </Link>
                  </td>
                </tr>
              ))}
              {myProjects.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No projects assigned to {activeEmployee}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Personal Task Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Assigned Tasks
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center">
            <ListChecks className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
        </div>

        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              In Progress
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.inProgress}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center">
            <Clock className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          </div>
        </div>

        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Completed
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.completed}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Hours Logged
            </span>
            <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.totalHours} hrs
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center">
            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
        </div>
      </div>

      {/* Assigned Tasks Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            My Assigned Tasks ({myTasks.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Task Name</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Hours (Est / Actual)</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {myTasks.map((t) => {
                const proj = projectMap.get(t.projectId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {t.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {proj ? `${proj.code} — ${proj.name}` : 'Project'}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {t.dueDate}
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <TaskStatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {t.estimatedHours}h / <strong>{t.actualHours}h</strong>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleComplete(t)}
                        className="btn-secondary h-7 px-2.5 text-xs"
                      >
                        {t.status === 'Completed' ? 'Reopen' : 'Mark Complete'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
