import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { PriorityBadge, TaskStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { Priority, Task, TaskStatus } from '../types/kpi';

const EMPTY_TASK: Omit<Task, 'id'> = {
  projectId: '',
  name: '',
  assignedEmployee: '',
  startDate: '2026-11-01',
  dueDate: '2026-11-30',
  completionDate: '',
  priority: 'Medium',
  status: 'Pending',
  estimatedHours: 40,
  actualHours: 0,
};

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const { projects, tasks, addTask, updateTask, deleteTask } = useDashboard();
  const isEmployeeRole = user?.role === 'Employee';
  const canManageTasks = user?.role === 'Team Lead' || user?.role === 'Employee';
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formState, setFormState] = useState<Omit<Task, 'id'>>(EMPTY_TASK);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (isEmployeeRole && user?.name && t.assignedEmployee !== user.name) return false;
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q) {
        const projName = projectMap.get(t.projectId)?.name.toLowerCase() ?? '';
        return (
          t.name.toLowerCase().includes(q) ||
          t.assignedEmployee.toLowerCase().includes(q) ||
          projName.includes(q)
        );
      }
      return true;
    });
  }, [tasks, projectFilter, statusFilter, search, projectMap, isEmployeeRole, user?.name]);

  const openCreateModal = () => {
    setEditingTask(null);
    setFormState({
      ...EMPTY_TASK,
      projectId: projects[0]?.id ?? '',
    });
    setModalOpen(true);
  };

  const openEditModal = (t: Task) => {
    setEditingTask(t);
    const { id: _id, ...rest } = t;
    setFormState(rest);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const completionDate =
      formState.status === 'Completed' && !formState.completionDate
        ? new Date().toISOString().slice(0, 10)
        : formState.status !== 'Completed'
          ? ''
          : formState.completionDate;

    const payload = { ...formState, completionDate };
    if (editingTask) {
      updateTask({ ...payload, id: editingTask.id });
    } else {
      addTask(payload);
    }
    setModalOpen(false);
  };

  const quickMarkComplete = (t: Task) => {
    const nextStatus: TaskStatus = t.status === 'Completed' ? 'In Progress' : 'Completed';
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Task Management
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Adding, updating, or completing tasks automatically recalculates project completion % and all KPIs.
          </p>
        </div>
        {canManageTasks && (
          <button
            onClick={openCreateModal}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card-surface p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search task, assignee, or project..."
            className="input-field w-full pl-9"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="input-field"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
          className="input-field"
        >
          <option value="all">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {/* Tasks Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Task Name</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Dates (Start / Due / Done)</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Hours (Est / Act)</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((t) => {
                const proj = projectMap.get(t.projectId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {t.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {proj ? `${proj.code} — ${proj.name}` : 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {t.assignedEmployee}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <div>S: {t.startDate}</div>
                      <div>D: {t.dueDate}</div>
                      {t.completionDate && (
                        <div className="text-emerald-600 dark:text-emerald-400">
                          C: {t.completionDate}
                        </div>
                      )}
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
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canManageTasks ? (
                        <>
                          <button
                            onClick={() => quickMarkComplete(t)}
                            className={`p-1.5 rounded-lg mr-1 ${
                              t.status === 'Completed'
                                ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                                : 'text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                            title={
                              t.status === 'Completed'
                                ? 'Reopen task'
                                : 'Mark as Completed'
                            }
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 mr-1"
                            title="Edit Task"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteTask(t.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete Task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">View Only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingTask ? 'Update Task' : 'Add New Task'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Task Name</label>
                <input
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Project</label>
                  <select
                    required
                    value={formState.projectId}
                    onChange={(e) => setFormState({ ...formState, projectId: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Assigned Employee</label>
                  <input
                    required
                    value={formState.assignedEmployee}
                    onChange={(e) =>
                      setFormState({ ...formState, assignedEmployee: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  <label className="block text-xs font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={formState.dueDate}
                    onChange={(e) => setFormState({ ...formState, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Completion Date</label>
                  <input
                    type="date"
                    value={formState.completionDate}
                    onChange={(e) =>
                      setFormState({ ...formState, completionDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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
                      setFormState({ ...formState, status: e.target.value as TaskStatus })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Est. Hours</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.estimatedHours}
                    onChange={(e) =>
                      setFormState({ ...formState, estimatedHours: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Actual Hours</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.actualHours}
                    onChange={(e) =>
                      setFormState({ ...formState, actualHours: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-brand-600 hover:bg-brand-700 text-white"
                >
                  {editingTask ? 'Save Task' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
