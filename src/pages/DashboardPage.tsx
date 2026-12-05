import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, Line, Pie } from 'react-chartjs-2';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  PauseCircle,
  Search,
} from 'lucide-react';
import { getChartThemeColors } from '../components/ChartSetup';
import { FilterBar } from '../components/FilterBar';
import { KPIStatusBadge, ProjectStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { KPIStatus } from '../types/kpi';
import {
  computeTeamLeadPerformance,
  computeWorkforceDistribution,
  getProjectCompletionPct,
} from '../utils/kpiEngine';

const CHART_PALETTE = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ef4444',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { overview, filteredProjects, filteredTasks, allKPIs, theme } = useDashboard();
  const colors = getChartThemeColors(theme === 'dark');

  const isTeamLead = user?.role === 'Team Lead';
  const isHR = user?.role === 'HR';
  const teamLeadScope = isTeamLead ? user?.name : undefined;

  const teamLeadPerf = useMemo(
    () => computeTeamLeadPerformance(filteredProjects, filteredTasks, teamLeadScope),
    [filteredProjects, filteredTasks, teamLeadScope]
  );

  const [hrSearch, setHrSearch] = useState('');
  const [hrDeptFilter, setHrDeptFilter] = useState('All');

  const workforce = useMemo(
    () => computeWorkforceDistribution(filteredProjects, filteredTasks),
    [filteredProjects, filteredTasks]
  );

  const hrDepartments = useMemo(() => {
    const depts = new Set<string>();
    workforce.workingList.forEach((e) => depts.add(e.department));
    workforce.benchList.forEach((e) => depts.add(e.department));
    return ['All', ...Array.from(depts).sort()];
  }, [workforce]);

  const matchesHrFilter = (
    name: string,
    employeeId: string,
    designation: string,
    department: string,
    extra: string
  ) => {
    if (hrDeptFilter !== 'All' && department !== hrDeptFilter) return false;
    const q = hrSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      name.toLowerCase().includes(q) ||
      employeeId.toLowerCase().includes(q) ||
      designation.toLowerCase().includes(q) ||
      department.toLowerCase().includes(q) ||
      extra.toLowerCase().includes(q)
    );
  };

  const filteredWorkingList = useMemo(
    () =>
      workforce.workingList.filter((emp) =>
        matchesHrFilter(
          emp.name,
          emp.employeeId,
          emp.designation,
          emp.department,
          `${emp.assignedProjects.join(' ')} ${emp.teamLead}`
        )
      ),
    [workforce.workingList, hrSearch, hrDeptFilter]
  );

  const filteredBenchList = useMemo(
    () =>
      workforce.benchList.filter((emp) =>
        matchesHrFilter(
          emp.name,
          emp.employeeId,
          emp.designation,
          emp.department,
          emp.availabilityStatus
        )
      ),
    [workforce.benchList, hrSearch, hrDeptFilter]
  );

  const onHoldProjectsCount = filteredProjects.filter(
    (p) => p.status === 'On Hold' || p.status === 'Not Started'
  ).length;

  const budgetUtilPct =
    overview.totalBudget > 0 ? (overview.actualSpent / overview.totalBudget) * 100 : 0;
  const remainingBudget = overview.totalBudget - overview.actualSpent;

  const spiKpi = allKPIs.find((k) => k.id === 4);
  const onTimeKpi = allKPIs.find((k) => k.id === 2);
  const completionKpi = allKPIs.find((k) => k.id === 1);

  const completionStatus: KPIStatus =
    overview.overallCompletionPct >= 75
      ? 'On Track'
      : overview.overallCompletionPct >= 50
        ? 'At Risk'
        : 'Critical';

  const budgetStatus: KPIStatus =
    budgetUtilPct <= 85 ? 'On Track' : budgetUtilPct <= 100 ? 'At Risk' : 'Critical';

  const scheduleStatus: KPIStatus = spiKpi?.status ?? 'On Track';

  const countMetrics = [
    {
      label: 'Total Projects',
      value: overview.totalProjects,
      sub: 'In portfolio',
      to: '/projects/all',
      borderClass: 'border-t-2 border-t-blue-600',
      iconBg: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      icon: FolderKanban,
    },
    {
      label: 'Active Projects',
      value: overview.activeProjects,
      sub: 'In progress',
      to: '/projects/active',
      borderClass: 'border-t-2 border-t-sky-600',
      iconBg: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      icon: Activity,
    },
    {
      label: 'Completed Projects',
      value: overview.completedProjects,
      sub: 'Delivered',
      to: '/projects/completed',
      borderClass: 'border-t-2 border-t-emerald-600',
      iconBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      icon: CheckCircle2,
    },
    {
      label: 'Delayed Projects',
      value: overview.delayedProjects,
      sub: overview.delayedProjects > 0 ? 'Behind schedule' : 'None delayed',
      to: '/projects/delayed',
      tone: overview.delayedProjects > 0 ? 'text-red-700 dark:text-red-400' : '',
      borderClass: 'border-t-2 border-t-red-600',
      iconBg: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
      icon: AlertTriangle,
    },
    {
      label: 'On Hold Projects',
      value: onHoldProjectsCount,
      sub: onHoldProjectsCount > 0 ? 'Paused / Not started' : 'None on hold',
      to: '/projects/all',
      tone: onHoldProjectsCount > 0 ? 'text-amber-700 dark:text-amber-400' : '',
      borderClass: 'border-t-2 border-t-amber-500',
      iconBg: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      icon: PauseCircle,
    },
  ];

  // Chart 1: Budget vs Actual Spending (clean blue & slate palette)
  const budgetVsActualData = {
    labels: filteredProjects.map((p) => p.code),
    datasets: [
      {
        label: 'Allocated Budget (₹)',
        data: filteredProjects.map((p) => p.budget),
        backgroundColor: theme === 'dark' ? '#475569' : '#93c5fd',
        borderRadius: 3,
      },
      {
        label: 'Actual Spending (₹)',
        data: filteredProjects.map((p) => p.actualCost),
        backgroundColor: theme === 'dark' ? '#3b82f6' : '#1e3a5f',
        borderRadius: 3,
      },
    ],
  };

  // Chart 2: Overall Completion Trend (blue line + emerald target benchmark)
  const trendLabels = completionKpi?.historicalTrend.map((p) => p.label) ?? [
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
  ];
  const completionTrendData = {
    labels: trendLabels,
    datasets: [
      {
        label: 'Completion (%)',
        data: completionKpi?.historicalTrend.map((p) => p.value) ?? [0, 0, 0, 0, 0, 0],
        borderColor: theme === 'dark' ? '#60a5fa' : '#2563eb',
        backgroundColor: theme === 'dark' ? 'rgba(96, 165, 250, 0.12)' : 'rgba(37, 99, 235, 0.08)',
        fill: true,
        borderWidth: 2,
        tension: 0.25,
        pointRadius: 3,
        pointBackgroundColor: theme === 'dark' ? '#60a5fa' : '#2563eb',
      },
      {
        label: 'Target (%)',
        data: Array(trendLabels.length).fill(completionKpi?.target ?? 85),
        borderColor: '#10b981',
        borderDash: [4, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        tension: 0,
      },
    ],
  };

  const chartOptionsBase = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: colors.text,
          boxWidth: 10,
          boxHeight: 10,
          font: { size: 11 },
        },
      },
      tooltip: {
        backgroundColor: colors.tooltipBg,
        titleColor: colors.tooltipText,
        bodyColor: colors.tooltipText,
        borderColor: colors.tooltipBorder,
        borderWidth: 1,
        padding: 10,
      },
    },
    scales: {
      x: {
        ticks: { color: colors.text, font: { size: 11 } },
        grid: { display: false },
      },
      y: {
        ticks: { color: colors.text, font: { size: 11 } },
        grid: { color: colors.grid },
      },
    },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-[#DCE3EC] dark:border-slate-800">
        <div>
          <h1 className="page-title">Executive Dashboard</h1>
          <p className="page-subtitle">
            Portfolio health, completion progress, budget utilization, and schedule performance.
          </p>
        </div>
        <Link to="/reports" className="btn-secondary">
          Export Report
        </Link>
      </div>

      {/* Filters */}
      <FilterBar showCategoryFilter={false} showStatusFilter={false} />

      {/* 1. Core Portfolio Counts */}
      <section aria-label="Portfolio Counts" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {countMetrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.label}
              to={m.to}
              className={`card-surface ${m.borderClass} p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">{m.label}</p>
                <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${m.iconBg}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <p
                className={`text-2xl font-semibold tracking-tight mt-1 tabular-nums ${
                  m.tone || 'text-slate-900 dark:text-white'
                }`}
              >
                {m.value}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{m.sub}</p>
            </Link>
          );
        })}
      </section>

      {/* 2. Core Performance Indicators */}
      <section aria-label="Performance Indicators" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Overall Project Completion */}
        <div className="card-surface p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">
                Overall Project Completion
              </p>
              <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {overview.overallCompletionPct.toFixed(1)}%
              </p>
            </div>
            <KPIStatusBadge status={completionStatus} />
          </div>
          <div className="mt-4">
            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-600 dark:bg-brand-400 rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, overview.overallCompletionPct))}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              {filteredTasks.filter((t) => t.status === 'Completed').length} of {filteredTasks.length}{' '}
              tasks completed
            </p>
          </div>
        </div>

        {/* Budget Performance */}
        <div className="card-surface p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">
                Budget Performance
              </p>
              <KPIStatusBadge status={budgetStatus} />
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EC] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  <th className="py-1 text-left">Budget Details</th>
                  <th className="py-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 tabular-nums">
                <tr>
                  <td className="py-1.5 text-slate-600 dark:text-slate-300">Total Budget</td>
                  <td className="py-1.5 text-right font-semibold text-[#1E293B] dark:text-white">
                    ₹{overview.totalBudget.toLocaleString('en-IN')}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 text-slate-600 dark:text-slate-300">Budget Used</td>
                  <td className="py-1.5 text-right font-semibold text-[#1E293B] dark:text-white">
                    ₹{overview.actualSpent.toLocaleString('en-IN')}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 text-slate-600 dark:text-slate-300">Remaining Budget</td>
                  <td
                    className={`py-1.5 text-right font-semibold ${
                      remainingBudget < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    ₹{remainingBudget.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] mb-1.5 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">Budget Utilization</span>
              <span className="font-semibold text-[#1E293B] dark:text-slate-200">
                {budgetUtilPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  budgetUtilPct > 100
                    ? 'bg-red-600'
                    : budgetUtilPct > 90
                      ? 'bg-amber-500'
                      : 'bg-brand-600 dark:bg-brand-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, budgetUtilPct))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Schedule Performance */}
        <div className="card-surface p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">
                Schedule Performance
              </p>
              <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {spiKpi ? spiKpi.value.toFixed(2) : '—'}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">SPI</span>
              </p>
            </div>
            <KPIStatusBadge status={scheduleStatus} />
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>On-Time Delivery Rate</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {onTimeKpi ? `${onTimeKpi.value.toFixed(1)}%` : '—'}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Restrained Charts */}
      <section aria-label="Portfolio Trends" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-surface p-4">
          <div className="mb-3">
            <h2 className="section-title">Budget vs. Actual Spending</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Allocated budget compared against actual expenditure per project (₹)
            </p>
          </div>
          <div className="h-60">
            <Bar
              data={budgetVsActualData}
              options={{
                ...chartOptionsBase,
                scales: {
                  ...chartOptionsBase.scales,
                  y: {
                    ...chartOptionsBase.scales.y,
                    ticks: {
                      color: colors.text,
                      font: { size: 11 },
                      callback: (v) => `₹${(Number(v) / 1000).toFixed(0)}k`,
                    },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="card-surface p-4">
          <div className="mb-3">
            <h2 className="section-title">Project Completion Trend</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monthly portfolio completion rate against target benchmark
            </p>
          </div>
          <div className="h-60">
            <Line
              data={completionTrendData}
              options={{
                ...chartOptionsBase,
                scales: {
                  ...chartOptionsBase.scales,
                  y: {
                    ...chartOptionsBase.scales.y,
                    min: 0,
                    max: 100,
                    ticks: {
                      color: colors.text,
                      font: { size: 11 },
                      callback: (v) => `${v}%`,
                    },
                  },
                },
              }}
            />
          </div>
        </div>
      </section>

      {/* 4. Project Status Summary Table */}
      <section aria-label="Project Summary Table" className="card-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-[#DCE3EC] dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900">
          <div>
            <h2 className="section-title">Project Overview</h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Current status, task completion, and budget standing across portfolio projects
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
          >
            View all projects <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 divide-x divide-[#DCE3EC]/60 dark:divide-slate-800">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Project</th>
                <th className="py-2.5 px-4">Manager</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Completion</th>
                <th className="py-2.5 px-4 text-right">Spent / Budget</th>
                <th className="py-2.5 px-4 text-right">Target Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredProjects.map((project) => {
                const completionPct = getProjectCompletionPct(project.id, filteredTasks);
                const overBudget = project.actualCost > project.budget;
                return (
                  <tr
                    key={project.id}
                    onClick={() => navigate(`/projects/${project.id}`)}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {project.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                      <Link
                        to={`/projects/${project.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {project.name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {project.manager}
                    </td>
                    <td className="py-2.5 px-4">
                      <ProjectStatusBadge status={project.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-xs font-medium text-slate-700 dark:text-slate-200">
                      {completionPct.toFixed(0)}%
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right tabular-nums text-xs ${
                        overBudget
                          ? 'text-red-700 dark:text-red-400 font-medium'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      ₹{project.actualCost.toLocaleString('en-IN')} / ₹
                      {project.budget.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {project.endDate}
                    </td>
                  </tr>
                );
              })}
              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No projects match the current filter selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. HR Workforce Distribution (HR Role) */}
      {isHR && (
        <section aria-label="Workforce Overview" className="card-surface p-5 space-y-6">
          <div className="pb-3 border-b border-[#DCE3EC] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Workforce Distribution</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Active employees assigned to active projects vs. employees on bench (counted once per employee)
              </p>
            </div>
            <span className="text-xs font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
              Total Employees: <strong className="text-[#1E293B] dark:text-white">{workforce.totalEmployees}</strong>
            </span>
          </div>

          {workforce.totalEmployees === 0 ? (
            <div className="py-10 text-center rounded-lg border border-dashed border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/40">
              <p className="text-sm font-medium text-[#1E293B] dark:text-slate-200">
                No active employee records available
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                Employee workforce metrics will appear once active employee and project records are loaded.
              </p>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40">
                  <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">Total Employees</p>
                  <p className="text-2xl font-semibold text-[#1E293B] dark:text-white mt-1 tabular-nums">
                    {workforce.totalEmployees}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                    100.0% active organization roster
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40">
                  <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">Working on Projects</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <p className="text-2xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      {workforce.employeesOnProjects}
                    </p>
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-300 tabular-nums">
                      ({workforce.onProjectsPct.toFixed(1)}%)
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                    Assigned to at least one active project
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40">
                  <p className="text-xs font-bold text-[#1E293B] dark:text-slate-200">On Bench</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      {workforce.employeesOnBench}
                    </p>
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                      ({workforce.benchPct.toFixed(1)}%)
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                    Available for project allocation
                  </p>
                </div>
              </div>

              {/* Horizontal Stacked Workforce Distribution Bar */}
              <div className="p-4 rounded-lg border border-[#DCE3EC] dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1E293B] dark:text-slate-200">
                    Workforce Allocation Breakdown
                  </span>
                  <div className="flex flex-wrap items-center gap-4 text-[#475569] dark:text-slate-300 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 dark:bg-blue-500" />
                      Working on Projects: <strong>{workforce.employeesOnProjects}</strong> ({workforce.onProjectsPct.toFixed(1)}%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 dark:bg-amber-500" />
                      On Bench: <strong>{workforce.employeesOnBench}</strong> ({workforce.benchPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                <div
                  className="w-full h-7 rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 flex border border-[#DCE3EC] dark:border-slate-700"
                  role="img"
                  aria-label={`Working on Projects ${workforce.onProjectsPct.toFixed(1)}%, On Bench ${workforce.benchPct.toFixed(1)}%`}
                >
                  {workforce.onProjectsPct > 0 && (
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-[11px] font-medium text-white tabular-nums transition-all duration-300"
                      style={{ width: `${workforce.onProjectsPct}%` }}
                      title={`Working on Projects: ${workforce.employeesOnProjects} (${workforce.onProjectsPct.toFixed(1)}%)`}
                    >
                      {workforce.onProjectsPct >= 14 ? `${workforce.onProjectsPct.toFixed(1)}%` : ''}
                    </div>
                  )}
                  {workforce.benchPct > 0 && (
                    <div
                      className="h-full bg-amber-400 dark:bg-amber-500 flex items-center justify-center text-[11px] font-medium text-slate-900 tabular-nums transition-all duration-300"
                      style={{ width: `${workforce.benchPct}%` }}
                      title={`On Bench: ${workforce.employeesOnBench} (${workforce.benchPct.toFixed(1)}%)`}
                    >
                      {workforce.benchPct >= 14 ? `${workforce.benchPct.toFixed(1)}%` : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* Search and Department Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={hrSearch}
                    onChange={(e) => setHrSearch(e.target.value)}
                    placeholder="Search by name, ID, designation, project, or lead..."
                    aria-label="Search workforce employees"
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#DCE3EC] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E293B] dark:text-slate-100 placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="hr-dept-filter"
                    className="text-xs font-medium text-[#64748B] dark:text-slate-400"
                  >
                    Department:
                  </label>
                  <select
                    id="hr-dept-filter"
                    value={hrDeptFilter}
                    onChange={(e) => setHrDeptFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-md border border-[#DCE3EC] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E293B] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    {hrDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Employee Details Tables */}
              <div className="space-y-6">
                {/* Employees Working on Projects */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                      Employees Working on Projects
                    </h3>
                    <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      Showing {filteredWorkingList.length} of {workforce.workingList.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-[#DCE3EC] dark:border-slate-800">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8FAFC] dark:bg-slate-800/60 border-b border-[#DCE3EC] dark:border-slate-800">
                        <tr>
                          <th className="table-header py-2.5 px-4 text-left">Employee Name</th>
                          <th className="table-header py-2.5 px-4 text-left">Employee ID</th>
                          <th className="table-header py-2.5 px-4 text-left">Designation</th>
                          <th className="table-header py-2.5 px-4 text-left">Assigned Project</th>
                          <th className="table-header py-2.5 px-4 text-left">Team Lead</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE3EC] dark:divide-slate-800">
                        {filteredWorkingList.map((emp) => (
                          <tr
                            key={emp.employeeId}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 px-4 font-medium text-[#1E293B] dark:text-slate-100">
                              {emp.name}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                              {emp.employeeId}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {emp.designation}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {emp.assignedProjects.join(', ')}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {emp.teamLead}
                            </td>
                          </tr>
                        ))}
                        {filteredWorkingList.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                            >
                              No project-assigned employees match the current filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Employees on Bench */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                      Employees on Bench
                    </h3>
                    <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      Showing {filteredBenchList.length} of {workforce.benchList.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-[#DCE3EC] dark:border-slate-800">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8FAFC] dark:bg-slate-800/60 border-b border-[#DCE3EC] dark:border-slate-800">
                        <tr>
                          <th className="table-header py-2.5 px-4 text-left">Employee Name</th>
                          <th className="table-header py-2.5 px-4 text-left">Employee ID</th>
                          <th className="table-header py-2.5 px-4 text-left">Designation</th>
                          <th className="table-header py-2.5 px-4 text-left">Department</th>
                          <th className="table-header py-2.5 px-4 text-left">Availability Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE3EC] dark:divide-slate-800">
                        {filteredBenchList.map((emp) => (
                          <tr
                            key={emp.employeeId}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 px-4 font-medium text-[#1E293B] dark:text-slate-100">
                              {emp.name}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                              {emp.employeeId}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {emp.designation}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {emp.department}
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
                                {emp.availabilityStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {filteredBenchList.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                            >
                              No bench employees match the current filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* 6. Team Lead Performance */}
      <section aria-label="Team Lead Performance" className="card-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-[#DCE3EC] dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900">
          <h2 className="section-title">Team Lead Performance</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Task completion progress and delivery indicators across {isTeamLead ? 'your assigned projects' : 'team leads'}
          </p>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 h-60">
            {teamLeadPerf.length > 0 ? (
              <Pie
                data={{
                  labels: teamLeadPerf.map((t) => `${t.name} (${(t.completionPct ?? 0).toFixed(0)}%)`),
                  datasets: [
                    {
                      label: 'Completion %',
                      data: teamLeadPerf.map((t) => Number((t.completionPct ?? 0).toFixed(1))),
                      backgroundColor: teamLeadPerf.map(
                        (_, idx) => CHART_PALETTE[idx % CHART_PALETTE.length]
                      ),
                      borderColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                      borderWidth: 2,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  animation: {
                    animateRotate: true,
                    animateScale: true,
                    duration: 950,
                    easing: 'easeOutQuart',
                  },
                  plugins: chartOptionsBase.plugins,
                }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No Data Available
              </div>
            )}
          </div>

          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EC] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  <th className="py-2.5 px-4">Team Lead</th>
                  <th className="py-2.5 px-4 text-right">Performance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {teamLeadPerf.map((tl) => (
                  <tr key={tl.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 font-medium text-[#1E293B] dark:text-white">{tl.name}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-medium min-w-[150px]">
                      {tl.completionPct === null ? (
                        <span className="text-slate-400">No Data Available</span>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-brand-600 dark:bg-brand-400 rounded-full"
                              style={{ width: `${Math.min(100, tl.completionPct)}%` }}
                            />
                          </div>
                          <span>{tl.completionPct.toFixed(0)}%</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
