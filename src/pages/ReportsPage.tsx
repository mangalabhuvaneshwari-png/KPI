import React, { useMemo, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import type { Chart as ChartJS } from 'chart.js';
import { Download, FileSpreadsheet, FileText, Table } from 'lucide-react';
import { getChartThemeColors } from '../components/ChartSetup';
import { useDashboard } from '../context/DashboardContext';
import type { ProjectStatus } from '../types/kpi';
import { computeOverviewSummary, getProjectCompletionPct } from '../utils/kpiEngine';
import { exportToCSV, exportToExcel, exportToPDF } from '../utils/exportUtils';

type ReportType =
  | 'project-summary'
  | 'project-progress'
  | 'budget-cost'
  | 'project-status';

const REPORT_TYPES: { id: ReportType; label: string; subtitle: string }[] = [
  {
    id: 'project-summary',
    label: 'Project Summary Report',
    subtitle: 'High-level portfolio summary across managers, timelines, progress, and budgets',
  },
  {
    id: 'project-progress',
    label: 'Project Progress Report',
    subtitle: 'Task completion progress and milestone delivery across selected projects',
  },
  {
    id: 'budget-cost',
    label: 'Project Budget & Cost Report',
    subtitle: 'Allocated budgets, actual project spending, and remaining balances',
  },
  {
    id: 'project-status',
    label: 'Project Status Report',
    subtitle: 'Lifecycle status overview across active, completed, delayed, and on-hold projects',
  },
];

export const ReportsPage: React.FC = () => {
  const { projects, tasks, theme } = useDashboard();
  const colors = getChartThemeColors(theme === 'dark');
  const chartRef = useRef<ChartJS<'bar'> | null>(null);

  const [reportType, setReportType] = useState<ReportType>('project-summary');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [periodLabel, setPeriodLabel] = useState<'Monthly' | 'Quarterly'>('Monthly');

  const reportingDate = new Date().toISOString().slice(0, 10);

  const scopedProjects = useMemo(() => {
    return projects.filter((p) => {
      if (selectedProjectId !== 'all' && p.id !== selectedProjectId) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [projects, selectedProjectId, statusFilter]);

  const scopedTasks = useMemo(() => {
    const ids = new Set(scopedProjects.map((p) => p.id));
    return tasks.filter((t) => ids.has(t.projectId));
  }, [scopedProjects, tasks]);

  const scopedOverview = useMemo(
    () => computeOverviewSummary(scopedProjects, scopedTasks),
    [scopedProjects, scopedTasks]
  );

  const activeMeta = REPORT_TYPES.find((r) => r.id === reportType)!;

  const buildPayload = () => {
    let chartImg: string | null = null;
    try {
      chartImg = chartRef.current?.toBase64Image() ?? null;
    } catch {
      chartImg = null;
    }
    return {
      title: activeMeta.label,
      subtitle: activeMeta.subtitle,
      reportingDate,
      periodLabel,
      projects: scopedProjects,
      tasks: scopedTasks,
      overview: scopedOverview,
      chartImageDataUrl: chartImg,
    };
  };

  const chartData = useMemo(() => {
    if (reportType === 'budget-cost') {
      return {
        labels: scopedProjects.map((p) => p.code),
        datasets: [
          {
            label: 'Total Budget (₹)',
            data: scopedProjects.map((p) => p.budget),
            backgroundColor: 'rgba(99, 102, 241, 0.8)',
            borderRadius: 6,
          },
          {
            label: 'Actual Spending (₹)',
            data: scopedProjects.map((p) => p.actualCost),
            backgroundColor: 'rgba(14, 165, 233, 0.8)',
            borderRadius: 6,
          },
        ],
      };
    }

    if (reportType === 'project-status') {
      const statusCounts = {
        'Not Started': 0,
        'In Progress': 0,
        'On Hold': 0,
        Completed: 0,
        Delayed: 0,
      } as Record<ProjectStatus, number>;

      scopedProjects.forEach((project) => {
        statusCounts[project.status] += 1;
      });

      return {
        labels: Object.keys(statusCounts),
        datasets: [
          {
            label: 'Number of Projects',
            data: Object.values(statusCounts),
            backgroundColor: [
              'rgba(148, 163, 184, 0.82)',
              'rgba(99, 102, 241, 0.82)',
              'rgba(245, 158, 11, 0.82)',
              'rgba(16, 185, 129, 0.82)',
              'rgba(244, 63, 94, 0.82)',
            ],
            borderRadius: 6,
          },
        ],
      };
    }

    return {
      labels: scopedProjects.map((p) => p.code),
      datasets: [
        {
          label: 'Project Progress (%)',
          data: scopedProjects.map((p) =>
            Number(getProjectCompletionPct(p.id, scopedTasks).toFixed(1))
          ),
          backgroundColor: 'rgba(99, 102, 241, 0.82)',
          borderRadius: 6,
        },
      ],
    };
  }, [reportType, scopedProjects, scopedTasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports & Export Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Generate project summary, progress, budget & cost, and status reports, and download as PDF, Excel, or CSV.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => exportToPDF(buildPayload())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <FileText className="w-4 h-4" />
            Download PDF
          </button>
          <button
            onClick={() => exportToExcel(buildPayload())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Excel
          </button>
          <button
            onClick={() => exportToCSV(buildPayload())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Table className="w-4 h-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Report Configuration Controls */}
      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Report Type
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="input-field w-full"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Project Scope
          </label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="input-field w-full"
          >
            <option value="all">All Projects (Portfolio)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Project Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | 'all')}
            className="input-field w-full"
          >
            <option value="all">All Statuses</option>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
            <option value="Delayed">Delayed</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Reporting Cadence
          </label>
          <select
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value as 'Monthly' | 'Quarterly')}
            className="input-field w-full"
          >
            <option value="Monthly">Monthly Report</option>
            <option value="Quarterly">Quarterly Report</option>
          </select>
        </div>
      </div>

      {/* Report Visual Preview */}
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {activeMeta.label} ({periodLabel})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeMeta.subtitle} · Generated {reportingDate}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">
            <Download className="w-3.5 h-3.5" />
            {scopedProjects.length} Project(s)
          </span>
        </div>

        <div className="h-72">
          <Bar
            ref={chartRef}
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { labels: { color: colors.text, font: { size: 11 } } },
              },
              scales: {
                x: { ticks: { color: colors.text, font: { size: 11 } }, grid: { color: colors.grid } },
                y: { ticks: { color: colors.text, font: { size: 11 } }, grid: { color: colors.grid } },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
};
