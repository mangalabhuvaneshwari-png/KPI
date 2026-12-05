import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit2,
  History,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { PriorityBadge, ProjectStatusBadge, TaskStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { Priority, Task, TaskStatus } from '../types/kpi';

type TabKey = 'overview' | 'team' | 'tasks' | 'milestones';

const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'In Progress',
  'Under Review',
  'Completed',
  'Blocked',
];

function isOverdue(task: Task): boolean {
  if (task.status === 'Completed') return false;
  const today = new Date().toISOString().slice(0, 10);
  return Boolean(task.dueDate && task.dueDate < today);
}

function getTaskCompletionDisplay(task: Task): number {
  if (task.status === 'Completed') return 100;
  if (typeof task.completionPct === 'number') return task.completionPct;
  if (task.status === 'Under Review') return 80;
  if (task.status === 'In Progress') return 50;
  return 0;
}

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { projects, tasks, updateProject, addTask, updateTask, deleteTask } = useDashboard();

  const project = projects.find((p) => p.id === projectId);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);

  // Task filters
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatus | 'all'>('all');

  // Add Member modal
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');

  // Task Create/Edit modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState<Omit<Task, 'id'>>({
    projectId: projectId ?? '',
    name: '',
    description: '',
    assignedEmployee: '',
    startDate: '2026-11-01',
    dueDate: '2026-11-30',
    completionDate: '',
    priority: 'Medium',
    status: 'Not Started',
    completionPct: 0,
    estimatedHours: 24,
    actualHours: 0,
  });

  // Task Detail / Comments / History modal
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

  const canManageProject = user?.role === 'Team Lead' || user?.role === 'Employee';
  const isEmployeeRole = user?.role === 'Employee';

  const projectTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.projectId === projectId &&
          (!isEmployeeRole || t.assignedEmployee === user?.name)
      ),
    [tasks, projectId, isEmployeeRole, user?.name]
  );

  const inspectTask = useMemo(
    () => projectTasks.find((t) => t.id === inspectTaskId) ?? null,
    [projectTasks, inspectTaskId]
  );

  const teamLeaderName = useMemo(() => {
    if (!project) return '';
    return (
      project.teamLeader?.trim() ||
      project.teamMembers.find((m) => m.trim() && m !== project.manager) ||
      project.manager
    );
  }, [project]);

  // Eligible project members (explicit teamMembers + project manager + team leader, deduplicated)
  const eligibleMembers = useMemo(() => {
    if (!project) return [];
    const set = new Set<string>();
    if (project.manager) set.add(project.manager);
    if (teamLeaderName) set.add(teamLeaderName);
    project.teamMembers.forEach((m) => {
      if (m.trim()) set.add(m.trim());
    });
    return Array.from(set);
  }, [project, teamLeaderName]);

  // Team member stats derived strictly from this project's tasks (excluding Project Manager & Team Leader)
  const memberRows = useMemo(() => {
    if (!project) return [];
    const teamOnly = eligibleMembers.filter(
      (name) => name !== project.manager && name !== teamLeaderName
    );
    const visibleMembers =
      isEmployeeRole && user?.name
        ? teamOnly.filter((name) => name === user.name)
        : teamOnly;
    return visibleMembers.map((name, idx) => {
      const memberTasks = projectTasks.filter((t) => t.assignedEmployee === name);
      const completed = memberTasks.filter((t) => t.status === 'Completed').length;
      const inProgress = memberTasks.filter(
        (t) => t.status === 'In Progress' || t.status === 'Under Review'
      ).length;
      const pending = memberTasks.filter(
        (t) => t.status === 'Not Started' || t.status === 'Pending' || t.status === 'Blocked'
      ).length;
      const overdue = memberTasks.filter((t) => isOverdue(t)).length;
      return {
        employeeId: `EMP-${project.code}-${String(idx + 1).padStart(2, '0')}`,
        name,
        role: 'Project Team Member',
        responsibility: 'Execution of assigned project deliverables',
        assigned: memberTasks.length,
        completed,
        inProgress,
        pending,
        overdue,
        tasks: memberTasks,
      };
    });
  }, [project, eligibleMembers, projectTasks, teamLeaderName, isEmployeeRole, user?.name]);

  const filteredProjectTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return projectTasks.filter((t) => {
      if (taskStatusFilter !== 'all' && t.status !== taskStatusFilter) return false;
      if (q) {
        return (
          t.name.toLowerCase().includes(q) ||
          t.assignedEmployee.toLowerCase().includes(q) ||
          (t.description ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projectTasks, taskSearch, taskStatusFilter]);

  if (!project) {
    return (
      <div className="card-surface p-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Project not found.
        </p>
        <Link to="/projects" className="btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>
      </div>
    );
  }

  const employeeHasAccess =
    !isEmployeeRole ||
    (user?.name
      ? project.teamMembers.includes(user.name) ||
        project.manager === user.name ||
        project.teamLeader === user.name ||
        tasks.some((t) => t.projectId === project.id && t.assignedEmployee === user.name)
      : false);

  if (!employeeHasAccess) {
    return (
      <div className="card-surface p-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Access restricted: you are only authorized to view your own assigned projects.
        </p>
        <Link to="/projects" className="btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Projects
        </Link>
      </div>
    );
  }

  const totalTasksCount = projectTasks.length;
  const completedTasksCount = projectTasks.filter((t) => t.status === 'Completed').length;
  const overdueTasksCount = projectTasks.filter((t) => isOverdue(t)).length;
  const completionPct =
    totalTasksCount > 0 ? (completedTasksCount / totalTasksCount) * 100 : 0;

  const actualCompletionDate =
    project.status === 'Completed'
      ? projectTasks
          .map((t) => t.completionDate)
          .filter(Boolean)
          .sort()
          .pop() || project.endDate
      : null;

  const remainingBudget = project.budget - project.actualCost;
  const budgetUsedPct = project.budget > 0 ? (project.actualCost / project.budget) * 100 : 0;
  const milestonePct =
    project.milestonesTotal > 0
      ? (project.milestonesCompleted / project.milestonesTotal) * 100
      : 0;

  const openCreateTask = () => {
    setEditingTask(null);
    setTaskForm({
      projectId: project.id,
      name: '',
      description: '',
      assignedEmployee: eligibleMembers[0] ?? '',
      startDate: project.startDate,
      dueDate: project.endDate,
      completionDate: '',
      priority: 'Medium',
      status: 'Not Started',
      completionPct: 0,
      estimatedHours: 24,
      actualHours: 0,
    });
    setTaskModalOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    const { id: _id, ...rest } = t;
    setTaskForm({
      ...rest,
      description: rest.description ?? '',
      completionPct: getTaskCompletionDisplay(t),
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligibleMembers.includes(taskForm.assignedEmployee)) {
      return;
    }
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const completionDate =
      taskForm.status === 'Completed'
        ? taskForm.completionDate || new Date().toISOString().slice(0, 10)
        : '';
    const completionPct =
      taskForm.status === 'Completed' ? 100 : (taskForm.completionPct ?? 0);

    if (editingTask) {
      const history = [...(editingTask.history ?? [])];
      const actor = user?.name ?? 'System';
      if (editingTask.status !== taskForm.status) {
        history.unshift({
          id: `h-${Date.now()}-1`,
          actor,
          field: 'Status',
          oldValue: editingTask.status,
          newValue: taskForm.status,
          createdAt: now,
        });
      }
      if (editingTask.assignedEmployee !== taskForm.assignedEmployee) {
        history.unshift({
          id: `h-${Date.now()}-2`,
          actor,
          field: 'Assignee',
          oldValue: editingTask.assignedEmployee || 'Unassigned',
          newValue: taskForm.assignedEmployee,
          createdAt: now,
        });
      }
      if (editingTask.priority !== taskForm.priority) {
        history.unshift({
          id: `h-${Date.now()}-3`,
          actor,
          field: 'Priority',
          oldValue: editingTask.priority,
          newValue: taskForm.priority,
          createdAt: now,
        });
      }
      updateTask({
        ...taskForm,
        id: editingTask.id,
        completionDate,
        completionPct,
        history,
        comments: editingTask.comments ?? [],
      });
    } else {
      addTask({
        ...taskForm,
        projectId: project.id,
        completionDate,
        completionPct,
        comments: [],
        history: [
          {
            id: `h-${Date.now()}`,
            actor: user?.name ?? 'System',
            field: 'Created',
            oldValue: '',
            newValue: `${taskForm.name} (${taskForm.status})`,
            createdAt: now,
          },
        ],
      });
    }
    setTaskModalOpen(false);
  };

  const handleQuickStatusChange = (task: Task, newStatus: TaskStatus) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const history = [
      {
        id: `h-${Date.now()}`,
        actor: user?.name ?? 'System',
        field: 'Status',
        oldValue: task.status,
        newValue: newStatus,
        createdAt: now,
      },
      ...(task.history ?? []),
    ];
    updateTask({
      ...task,
      status: newStatus,
      completionPct: newStatus === 'Completed' ? 100 : getTaskCompletionDisplay(task),
      completionDate:
        newStatus === 'Completed' ? new Date().toISOString().slice(0, 10) : '',
      history,
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectTask || !commentInput.trim()) return;
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const comments = [
      {
        id: `c-${Date.now()}`,
        author: user?.name ?? 'User',
        body: commentInput.trim(),
        createdAt: now,
      },
      ...(inspectTask.comments ?? []),
    ];
    updateTask({ ...inspectTask, comments });
    setCommentInput('');
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newMemberName.trim();
    if (!clean || eligibleMembers.includes(clean)) return;
    updateProject({
      ...project,
      teamMembers: [...project.teamMembers, clean],
    });
    setNewMemberName('');
    setAddMemberOpen(false);
  };

  const selectedMemberData = selectedEmployee
    ? memberRows.find((m) => m.name === selectedEmployee) ?? null
    : null;

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'team', label: 'Team Members', count: memberRows.length },
    { key: 'tasks', label: 'Project Tasks', count: projectTasks.length },
    ...(!isEmployeeRole ? [{ key: 'milestones' as TabKey, label: 'Milestones & Progress' }] : []),
  ];

  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Link to="/projects" className="hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Projects
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-mono">{project.code}</span>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-medium text-slate-900 dark:text-white truncate">{project.name}</span>
      </nav>

      {/* Project Header */}
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {project.code}
              </span>
              <ProjectStatusBadge status={project.status} />
              <PriorityBadge priority={project.priority} />
            </div>
            <h1 className="page-title">{project.name}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl">
              {project.description || 'No description provided.'}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500 dark:text-slate-400 space-y-1 tabular-nums">
            <div>
              PM: <span className="font-medium text-slate-800 dark:text-slate-200">{project.manager}</span>
              {' · '}
              Team Leader:{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">{teamLeaderName}</span>
            </div>
            <div>
              {project.startDate} → {project.endDate}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                activeTab === tab.key
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] tabular-nums ${
                    activeTab === tab.key
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* TAB A: PROJECT OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="card-surface p-4 lg:col-span-2 space-y-4">
            <h2 className="section-title">Project Summary</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Project ID & Name</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                  <span className="font-mono text-slate-500 dark:text-slate-400 mr-1">
                    {project.code}
                  </span>
                  {project.name}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Project Manager</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">{project.manager}</p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Team Leader</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">{teamLeaderName}</p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Status & Priority</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <ProjectStatusBadge status={project.status} />
                  <PriorityBadge priority={project.priority} />
                </div>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Start Date</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {project.startDate}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Expected Completion</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {project.endDate}
                </p>
              </div>
              {actualCompletionDate && (
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Actual Completion</p>
                  <p className="font-medium text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                    {actualCompletionDate}
                  </p>
                </div>
              )}
              <div>
                <p className="text-slate-500 dark:text-slate-400">Employees Working</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {memberRows.length}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Tasks (Completed / Total)</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {completedTasksCount} / {totalTasksCount} ({completionPct.toFixed(1)}%)
                </p>
              </div>
              {!isEmployeeRole && (
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Milestones</p>
                  <p className="font-medium text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {project.milestonesCompleted} / {project.milestonesTotal} ({milestonePct.toFixed(0)}%)
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-500 dark:text-slate-400">Overall Completion Progress</span>
                <span className="font-medium tabular-nums">{completionPct.toFixed(1)}%</span>
              </div>
              <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-600 dark:bg-brand-400 rounded-full"
                  style={{ width: `${Math.min(100, completionPct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="card-surface p-4 space-y-3">
            <h2 className="section-title">Budget & Schedule</h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Allocated Budget</span>
                <span className="font-medium tabular-nums">₹{project.budget.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Actual Spent</span>
                <span className="font-medium tabular-nums">
                  ₹{project.actualCost.toLocaleString('en-IN')} ({budgetUsedPct.toFixed(1)}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Remaining Budget</span>
                <span
                  className={`font-medium tabular-nums ${
                    remainingBudget < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  ₹{remainingBudget.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">Overdue Tasks</span>
                <span className={`font-medium tabular-nums ${overdueTasksCount > 0 ? 'text-red-600' : ''}`}>
                  {overdueTasksCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB B & D: TEAM MEMBERS + INDIVIDUAL EMPLOYEE TASK VIEW */}
      {(activeTab === 'overview' || activeTab === 'team') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Project Team Members</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any employee to inspect their assigned tasks within {project.code}.
              </p>
            </div>
            {canManageProject && (
              <button onClick={() => setAddMemberOpen(true)} className="btn-primary">
                <UserPlus className="w-3.5 h-3.5" /> Add Member
              </button>
            )}
          </div>

          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Employee ID</th>
                    <th className="py-2.5 px-4">Employee Name</th>
                    <th className="py-2.5 px-4">Designation / Role</th>
                    <th className="py-2.5 px-4">Assigned Responsibility</th>
                    <th className="py-2.5 px-4 text-right">Assigned</th>
                    <th className="py-2.5 px-4 text-right">Completed</th>
                    <th className="py-2.5 px-4 text-right">In Progress</th>
                    <th className="py-2.5 px-4 text-right">Pending</th>
                    <th className="py-2.5 px-4 text-right">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {memberRows.map((m) => (
                    <tr
                      key={m.name}
                      onClick={() => setSelectedEmployee(m.name)}
                      className={`cursor-pointer transition-colors ${
                        selectedEmployee === m.name
                          ? 'bg-brand-50/60 dark:bg-brand-950/30'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {m.employeeId}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-brand-600 dark:text-brand-400 hover:underline">
                        {m.name}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {m.role}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {m.responsibility}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium">
                        {m.assigned}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-xs text-emerald-700 dark:text-emerald-400">
                        {m.completed}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-xs text-blue-700 dark:text-blue-400">
                        {m.inProgress}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {m.pending}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right tabular-nums text-xs font-medium ${
                          m.overdue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'
                        }`}
                      >
                        {m.overdue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Individual Employee Task View */}
          {selectedMemberData && (
            <div className="card-surface p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="section-title">
                    {selectedMemberData.name} — Assigned Tasks ({project.code})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedMemberData.completed} completed ·{' '}
                    {selectedMemberData.assigned - selectedMemberData.completed} pending · Progress:{' '}
                    {selectedMemberData.assigned > 0
                      ? ((selectedMemberData.completed / selectedMemberData.assigned) * 100).toFixed(0)
                      : 0}
                    %
                  </p>
                </div>
                <button
                  onClick={() => setSelectedEmployee(null)}
                  className="btn-secondary"
                >
                  Close
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3">Task</th>
                      <th className="py-2 px-3">Description</th>
                      <th className="py-2 px-3">Priority</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {selectedMemberData.tasks.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                          {t.name}
                        </td>
                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400 max-w-xs">
                          {t.description || '—'}
                        </td>
                        <td className="py-2 px-3">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="py-2 px-3 tabular-nums">
                          <span className={isOverdue(t) ? 'text-red-600 font-medium' : ''}>
                            {t.dueDate}
                            {isOverdue(t) ? ' (Overdue)' : ''}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <TaskStatusBadge status={t.status} />
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-medium">
                          {getTaskCompletionDisplay(t)}%
                        </td>
                      </tr>
                    ))}
                    {selectedMemberData.tasks.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500 dark:text-slate-400">
                          No tasks assigned to {selectedMemberData.name} in this project.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB C: PROJECT TASKS */}
      {(activeTab === 'overview' || activeTab === 'tasks') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search tasks in this project..."
                  className="input-field w-full pl-9"
                />
              </div>
              <select
                value={taskStatusFilter}
                onChange={(e) => setTaskStatusFilter(e.target.value as TaskStatus | 'all')}
                className="input-field"
              >
                <option value="all">All Statuses</option>
                {TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
                <option value="Pending">Pending</option>
              </select>
            </div>

            {canManageProject && (
              <button onClick={openCreateTask} className="btn-primary">
                <Plus className="w-3.5 h-3.5" /> Add Task
              </button>
            )}
          </div>

          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Task Name</th>
                    <th className="py-2.5 px-4">Assigned To</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Start Date</th>
                    <th className="py-2.5 px-4">Due Date</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Completion</th>
                    {canManageProject && <th className="py-2.5 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredProjectTasks.map((t) => {
                    const overdue = isOverdue(t);
                    const canUpdateThisTask = canManageProject;
                    return (
                      <tr
                        key={t.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => setInspectTaskId(t.id)}
                            className="font-medium text-slate-900 dark:text-white hover:text-brand-600 text-left"
                          >
                            {t.name}
                          </button>
                          {overdue && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">
                              <AlertCircle className="w-3 h-3" /> Overdue
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {t.assignedEmployee}
                        </td>
                        <td className="py-2.5 px-4">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="py-2.5 px-4 tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {t.startDate}
                        </td>
                        <td
                          className={`py-2.5 px-4 tabular-nums text-xs ${
                            overdue
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {t.dueDate}
                        </td>
                        <td className="py-2.5 px-4">
                          {canUpdateThisTask ? (
                            <select
                              value={t.status}
                              onChange={(e) =>
                                handleQuickStatusChange(t, e.target.value as TaskStatus)
                              }
                              className="h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              {TASK_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                              {t.status === 'Pending' && <option value="Pending">Pending</option>}
                            </select>
                          ) : (
                            <TaskStatusBadge status={t.status} />
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium">
                          {getTaskCompletionDisplay(t)}%
                        </td>
                        {canManageProject && (
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openEditTask(t)}
                                className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Edit Task"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deleteTask(t.id)}
                                className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                title="Delete Task"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {filteredProjectTasks.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        No tasks found in this project.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB E: MILESTONES & PROGRESS */}
      {activeTab === 'milestones' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="card-surface p-4 space-y-3">
            <h2 className="section-title">Milestones Summary</h2>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Completed Milestones</span>
              <span className="font-semibold tabular-nums">
                {project.milestonesCompleted} of {project.milestonesTotal} ({milestonePct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-600 dark:bg-brand-400 rounded-full"
                style={{ width: `${Math.min(100, milestonePct)}%` }}
              />
            </div>
            <div className="pt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Project Kickoff & Charter
                </span>
                <span className="tabular-nums text-slate-400">{project.startDate}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" /> Target Delivery Milestone
                </span>
                <span className="tabular-nums text-slate-400">{project.endDate}</span>
              </div>
            </div>
          </div>

          <div className="card-surface p-4 space-y-3">
            <h2 className="section-title">Task-Driven Progress Calculation</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Project completion is computed dynamically from actual task statuses in this project:
            </p>
            <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono text-xs">
              Completion % = (Completed Tasks / Total Project Tasks) × 100
              <div className="mt-1 text-slate-600 dark:text-slate-300">
                = ({completedTasksCount} / {totalTasksCount}) × 100 ={' '}
                <strong>{completionPct.toFixed(1)}%</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Project Member Modal */}
      {addMemberOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title">Add Team Member to {project.code}</h3>
              <button onClick={() => setAddMemberOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Employee Name</label>
                <input
                  required
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="e.g. Priya Nair"
                  className="input-field w-full"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAddMemberOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add to Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title">
                {editingTask ? 'Edit Task' : `New Task in ${project.code}`}
              </h3>
              <button onClick={() => setTaskModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Task Name</label>
                <input
                  required
                  type="text"
                  value={taskForm.name}
                  onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={taskForm.description ?? ''}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="textarea-field w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Assigned To (Project Members)</label>
                  <select
                    required
                    value={taskForm.assignedEmployee}
                    onChange={(e) => setTaskForm({ ...taskForm, assignedEmployee: e.target.value })}
                    className="input-field w-full"
                  >
                    {eligibleMembers.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Priority })}
                    className="input-field w-full"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Start Date</label>
                  <input
                    required
                    type="date"
                    value={taskForm.startDate}
                    onChange={(e) => setTaskForm({ ...taskForm, startDate: e.target.value })}
                    className="input-field w-full"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Due Date</label>
                  <input
                    required
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                    className="input-field w-full"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Status</label>
                  <select
                    value={taskForm.status}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, status: e.target.value as TaskStatus })
                    }
                    className="input-field w-full"
                  >
                    {TASK_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTaskModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Comments & History Modal */}
      {inspectTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="section-title">{inspectTask.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Assigned to {inspectTask.assignedEmployee} · Due {inspectTask.dueDate}
                </p>
              </div>
              <button onClick={() => setInspectTaskId(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectTask.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{inspectTask.description}</p>
            )}

            {/* Comments */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Comments
              </h4>
              {canManageProject && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Add a task update or comment..."
                    className="input-field flex-1"
                  />
                  <button type="submit" className="btn-primary">
                    Post
                  </button>
                </form>
              )}
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {(inspectTask.comments ?? []).map((c) => (
                  <div key={c.id} className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 text-xs">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{c.author}</span>
                      <span>{c.createdAt}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{c.body}</p>
                  </div>
                ))}
                {(inspectTask.comments ?? []).length === 0 && (
                  <p className="text-xs text-slate-400">No comments yet.</p>
                )}
              </div>
            </div>

            {/* History */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                <History className="w-3.5 h-3.5" /> Task History
              </h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                {(inspectTask.history ?? []).map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span>
                      <strong>{h.actor}</strong> updated {h.field}:{' '}
                      {h.oldValue ? `${h.oldValue} → ${h.newValue}` : h.newValue}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{h.createdAt}</span>
                  </div>
                ))}
                {(inspectTask.history ?? []).length === 0 && (
                  <p className="text-xs text-slate-400">No recorded changes yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
