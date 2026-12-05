import React from 'react';
import { Bar, Doughnut, Line, Radar } from 'react-chartjs-2';
import { useDashboard } from '../context/DashboardContext';
import type { KPICategoryId } from '../types/kpi';
import { CATEGORY_META, getProjectCompletionPct } from '../utils/kpiEngine';
import { getChartThemeColors } from './ChartSetup';

const ChartCard: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col">
    <div className="mb-4">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>
    <div className="relative h-64 w-full flex-1">{children}</div>
  </div>
);

export const AnalyticsCharts: React.FC = () => {
  const { filteredProjects, filteredTasks, allKPIs, theme } = useDashboard();
  const colors = getChartThemeColors(theme === 'dark');

  const commonScaleOptions = {
    x: {
      ticks: { color: colors.text, font: { size: 11 } },
      grid: { color: colors.grid },
    },
    y: {
      ticks: { color: colors.text, font: { size: 11 } },
      grid: { color: colors.grid },
    },
  };

  const commonPlugins = {
    legend: {
      labels: { color: colors.text, boxWidth: 12, font: { size: 11 } },
    },
    tooltip: {
      backgroundColor: colors.tooltipBg,
      titleColor: colors.tooltipText,
      bodyColor: colors.tooltipText,
      borderColor: colors.tooltipBorder,
      borderWidth: 1,
    },
  };

  // 1. Project completion trend – Line chart
  const completionKPI = allKPIs.find((k) => k.id === 1);
  const completionTrendData = {
    labels: completionKPI?.historicalTrend.map((p) => p.label) ?? ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
    datasets: [
      {
        label: 'Completion %',
        data: completionKPI?.historicalTrend.map((p) => p.value) ?? [0, 0, 0, 0, 0, 0],
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99, 102, 241, 0.14)',
        fill: true,
        tension: 0.35,
        pointRadius: 3.5,
      },
      {
        label: 'Target %',
        data: Array(6).fill(completionKPI?.target ?? 85),
        borderColor: '#10b981',
        borderDash: [5, 5],
        pointRadius: 0,
        tension: 0,
      },
    ],
  };

  // 2. Budget versus actual spending – Bar chart
  const budgetLabels = filteredProjects.map((p) => p.code);
  const budgetVsActualData = {
    labels: budgetLabels,
    datasets: [
      {
        label: 'Allocated Budget (₹)',
        data: filteredProjects.map((p) => p.budget),
        backgroundColor: 'rgba(99, 102, 241, 0.78)',
        borderRadius: 6,
      },
      {
        label: 'Actual Spent (₹)',
        data: filteredProjects.map((p) => p.actualCost),
        backgroundColor: 'rgba(14, 165, 233, 0.82)',
        borderRadius: 6,
      },
    ],
  };

  // 3. Project status distribution – Doughnut chart
  const statusOrder = ['In Progress', 'Completed', 'Delayed', 'On Hold', 'Not Started'] as const;
  const statusCounts = statusOrder.map(
    (st) => filteredProjects.filter((p) => p.status === st).length
  );
  const statusDistData = {
    labels: [...statusOrder],
    datasets: [
      {
        data: statusCounts,
        backgroundColor: ['#6366f1', '#10b981', '#f43f5e', '#f59e0b', '#94a3b8'],
        borderWidth: 0,
      },
    ],
  };

  // 4. Team productivity – Bar chart (per project completion % & velocity)
  const productivityData = {
    labels: filteredProjects.map((p) => p.code),
    datasets: [
      {
        label: 'Task Completion (%)',
        data: filteredProjects.map((p) => Number(getProjectCompletionPct(p.id, filteredTasks).toFixed(1))),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderRadius: 6,
      },
      {
        label: 'Story Points',
        data: filteredProjects.map((p) => p.storyPointsCompleted),
        backgroundColor: 'rgba(139, 92, 246, 0.75)',
        borderRadius: 6,
      },
    ],
  };

  // 5. Schedule performance – Line chart (SPI & On-Time Rate)
  const spiKPI = allKPIs.find((k) => k.id === 4);
  const onTimeKPI = allKPIs.find((k) => k.id === 2);
  const schedulePerfData = {
    labels: spiKPI?.historicalTrend.map((p) => p.label) ?? ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
    datasets: [
      {
        label: 'SPI (×100)',
        data: spiKPI?.historicalTrend.map((p) => Number((p.value * 100).toFixed(1))) ?? [],
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14, 165, 233, 0.12)',
        tension: 0.35,
        fill: true,
      },
      {
        label: 'On-Time Rate (%)',
        data: onTimeKPI?.historicalTrend.map((p) => p.value) ?? [],
        borderColor: '#6366f1',
        tension: 0.35,
      },
    ],
  };

  // 6. Quality performance – Bar chart
  const qualityData = {
    labels: filteredProjects.map((p) => p.code),
    datasets: [
      {
        label: 'Test Pass Rate (%)',
        data: filteredProjects.map((p) =>
          p.testCasesExecuted > 0
            ? Number(((p.testCasesPassed / p.testCasesExecuted) * 100).toFixed(1))
            : 0
        ),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderRadius: 6,
      },
      {
        label: 'First Pass Yield (%)',
        data: filteredProjects.map((p) =>
          p.itemsTested > 0
            ? Number(((p.itemsPassedFirstTime / p.itemsTested) * 100).toFixed(1))
            : 0
        ),
        backgroundColor: 'rgba(245, 158, 11, 0.8)',
        borderRadius: 6,
      },
    ],
  };

  // 7. Customer satisfaction – Line chart
  const csatKPI = allKPIs.find((k) => k.id === 21);
  const npsKPI = allKPIs.find((k) => k.id === 22);
  const csatData = {
    labels: csatKPI?.historicalTrend.map((p) => p.label) ?? ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
    datasets: [
      {
        label: 'CSAT (%)',
        data: csatKPI?.historicalTrend.map((p) => p.value) ?? [],
        borderColor: '#ec4899',
        backgroundColor: 'rgba(236, 72, 153, 0.14)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'NPS Score',
        data: npsKPI?.historicalTrend.map((p) => p.value) ?? [],
        borderColor: '#8b5cf6',
        tension: 0.35,
      },
    ],
  };

  // 8. KPI category performance – Radar chart (% of KPIs On Track / score per category)
  const categoryOrder: KPICategoryId[] = [
    'time-schedule',
    'cost-budget',
    'team-productivity',
    'quality',
    'customer-business',
  ];
  const categoryScores = categoryOrder.map((cat) => {
    const catKpis = allKPIs.filter((k) => k.category === cat);
    if (catKpis.length === 0) return 0;
    const scoreSum = catKpis.reduce((sum, k) => {
      if (k.status === 'On Track') return sum + 100;
      if (k.status === 'At Risk') return sum + 65;
      if (k.status === 'Critical') return sum + 35;
      return sum + 50;
    }, 0);
    return Math.round(scoreSum / catKpis.length);
  });

  const radarData = {
    labels: categoryOrder.map((c) => CATEGORY_META[c].shortLabel),
    datasets: [
      {
        label: 'Category Health Score',
        data: categoryScores,
        backgroundColor: 'rgba(99, 102, 241, 0.22)',
        borderColor: '#6366f1',
        pointBackgroundColor: '#6366f1',
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-5">
      <ChartCard title="1. Project Completion Trend" subtitle="6-month portfolio completion % vs target">
        <Line
          data={completionTrendData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="2. Budget vs Actual Spending" subtitle="Allocated budget compared with actual cost per project">
        <Bar
          data={budgetVsActualData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="3. Project Status Distribution" subtitle="Portfolio breakdown by current lifecycle status">
        <Doughnut
          data={statusDistData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              ...commonPlugins,
              legend: {
                position: 'right',
                labels: { color: colors.text, boxWidth: 12, font: { size: 11 } },
              },
            },
          }}
        />
      </ChartCard>

      <ChartCard title="4. Team Productivity & Velocity" subtitle="Task completion % and story points delivered per project">
        <Bar
          data={productivityData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="5. Schedule Performance" subtitle="Schedule Performance Index (SPI × 100) and On-Time Completion %">
        <Line
          data={schedulePerfData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="6. Quality Performance" subtitle="Test Pass Rate % and First Pass Yield % by project">
        <Bar
          data={qualityData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="7. Customer Satisfaction Trend" subtitle="CSAT % and Net Promoter Score (NPS) over last 6 months">
        <Line
          data={csatData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: commonScaleOptions,
          }}
        />
      </ChartCard>

      <ChartCard title="8. KPI Category Performance" subtitle="Aggregated health score across all 5 KPI categories">
        <Radar
          data={radarData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: commonPlugins,
            scales: {
              r: {
                min: 0,
                max: 100,
                ticks: { display: false, stepSize: 25 },
                grid: { color: colors.grid },
                angleLines: { color: colors.grid },
                pointLabels: { color: colors.text, font: { size: 11, weight: 600 } },
              },
            },
          }}
        />
      </ChartCard>
    </div>
  );
};
