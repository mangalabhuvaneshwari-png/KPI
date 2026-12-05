import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { ArrowLeft, Calendar, Check, TrendingDown, TrendingUp } from 'lucide-react';
import { getChartThemeColors } from '../components/ChartSetup';
import { KPIStatusBadge, ProjectStatusBadge } from '../components/StatusBadge';
import { useDashboard } from '../context/DashboardContext';
import type { ReportingPeriod } from '../types/kpi';
import { CATEGORY_META, computeAllKPIs } from '../utils/kpiEngine';

export const KPIDetailPage: React.FC = () => {
  const { kpiId } = useParams<{ kpiId: string }>();
  const { allKPIs, projects, tasks, kpiConfigs, updateKPIConfig, theme } = useDashboard();
  const colors = getChartThemeColors(theme === 'dark');

  const kpi = allKPIs.find((k) => k.id === Number(kpiId)) ?? allKPIs[0];

  const [prevKpiId, setPrevKpiId] = useState(kpi.id);
  const [targetInput, setTargetInput] = useState(String(kpi.target));
  const [periodInput, setPeriodInput] = useState<ReportingPeriod>(kpi.reportingPeriod);
  const [savedToast, setSavedToast] = useState(false);

  if (prevKpiId !== kpi.id) {
    setPrevKpiId(kpi.id);
    setTargetInput(String(kpi.target));
    setPeriodInput(kpi.reportingPeriod);
  }

  const handleConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (Number.isFinite(num)) {
      updateKPIConfig(kpi.id, num, periodInput);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    }
  };

  // Per-project breakdown for this exact KPI
  const projectRows = projects.map((proj) => {
    const projTasks = tasks.filter((t) => t.projectId === proj.id);
    const projKPI = computeAllKPIs([proj], projTasks, kpiConfigs).find((x) => x.id === kpi.id);
    return { project: proj, kpi: projKPI };
  });

  const chartData = {
    labels: kpi.historicalTrend.map((p) => p.label),
    datasets: [
      {
        label: `${kpi.name} (${kpi.unit})`,
        data: kpi.historicalTrend.map((p) => p.value),
        borderColor: CATEGORY_META[kpi.category].color,
        backgroundColor: `${CATEGORY_META[kpi.category].color}22`,
        fill: true,
        tension: 0.35,
        pointRadius: 4,
      },
      {
        label: 'Configured Target',
        data: Array(kpi.historicalTrend.length).fill(kpi.target),
        borderColor: '#10b981',
        borderDash: [6, 4],
        pointRadius: 0,
      },
    ],
  };

  const deltaPositive =
    kpi.deltaPercent !== null
      ? kpi.direction === 'lower-better'
        ? kpi.deltaPercent <= 0
        : kpi.deltaPercent >= 0
      : true;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/categories/${kpi.category}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {kpi.categoryLabel}
        </Link>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Calendar className="w-3.5 h-3.5" />
          Last Updated: {kpi.lastUpdated}
        </div>
      </div>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                KPI #{kpi.id} · {kpi.categoryLabel}
              </span>
              <KPIStatusBadge status={kpi.status} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{kpi.name}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">{kpi.description}</p>
            <div className="mt-3 inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Formula:</span>
              <code className="font-mono text-slate-900 dark:text-slate-100">{kpi.formula}</code>
              <span className="text-slate-400">({kpi.formulaInputsText})</span>
            </div>
          </div>

          {/* Current vs Previous Comparison */}
          <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                Current Value
              </span>
              <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {kpi.value === null ? 'No Data Available' : kpi.formattedValue}
              </span>
              {kpi.deltaPercent !== null && (
                <span
                  className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${
                    deltaPositive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {kpi.deltaPercent >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {kpi.deltaPercent >= 0 ? '+' : ''}
                  {kpi.deltaPercent.toFixed(1)}% vs prev ({kpi.formattedPreviousValue})
                </span>
              )}
            </div>
            <div className="h-12 w-px bg-slate-200 dark:bg-slate-700" />
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">
                Target ({kpi.reportingPeriod})
              </span>
              <span className="text-xl font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                {kpi.formattedTarget}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpi.breakdown.map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm"
          >
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              {item.label}
            </span>
            <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1 block tabular-nums">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {/* Chart + Target Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Monthly Progress & Historical Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            6-month performance trajectory compared against configured target
          </p>
          <div className="h-72">
            <Line
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { labels: { color: colors.text, font: { size: 11 } } },
                },
                scales: {
                  x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
                  y: { ticks: { color: colors.text }, grid: { color: colors.grid } },
                },
              }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Target & Reporting Configuration
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Adjust target threshold and evaluation cadence for this KPI.
          </p>
          <form onSubmit={handleConfigSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Value ({kpi.unit})
              </label>
              <input
                type="number"
                step="any"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="input-field w-full"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reporting Period
              </label>
              <select
                value={periodInput}
                onChange={(e) => setPeriodInput(e.target.value as ReportingPeriod)}
                className="input-field w-full"
              >
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </div>

            <button
              type="submit"
              className="btn-primary w-full"
            >
              {savedToast ? <Check className="w-4 h-4" /> : null}
              {savedToast ? 'Configuration Saved' : 'Save Configuration'}
            </button>
          </form>
        </div>
      </div>

      {/* Project-by-Project Breakdown Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Project-Level Breakdown for {kpi.name}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Manager</th>
                <th className="px-5 py-3">Project Status</th>
                <th className="px-5 py-3">Calculated Value</th>
                <th className="px-5 py-3">KPI Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {projectRows.map(({ project, kpi: pk }) => (
                <tr key={project.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                    {project.code} — {project.name}
                  </td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{project.manager}</td>
                  <td className="px-5 py-3">
                    <ProjectStatusBadge status={project.status} />
                  </td>
                  <td className="px-5 py-3 font-semibold tabular-nums">
                    {pk?.formattedValue ?? 'N/A'}
                  </td>
                  <td className="px-5 py-3">
                    <KPIStatusBadge status={pk?.status ?? 'No Data'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
