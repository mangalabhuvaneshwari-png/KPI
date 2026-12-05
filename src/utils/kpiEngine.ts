import type {
  AlertItem,
  AlertThresholds,
  FilterState,
  KPICategoryId,
  KPIComputed,
  KPIConfig,
  KPIDirection,
  KPIStatus,
  KPIUnit,
  OverviewSummary,
  Project,
  Task,
} from '../types/kpi';

export const CATEGORY_META: Record<
  KPICategoryId,
  { id: KPICategoryId; label: string; shortLabel: string; description: string; color: string }
> = {
  'time-schedule': {
    id: 'time-schedule',
    label: 'Project Performance',
    shortLabel: 'Project',
    description: 'Track task completion, on-time delivery, schedule variance, SPI, and milestone completion.',
    color: '#1e3a5f',
  },
  'cost-budget': {
    id: 'cost-budget',
    label: 'Financial Performance',
    shortLabel: 'Financial',
    description: 'Monitor budget variance, CPI, cost variance, estimate at completion, and budget utilization.',
    color: '#1e3a5f',
  },
  'team-productivity': {
    id: 'team-productivity',
    label: 'Resource & Team Performance',
    shortLabel: 'Resource & Team',
    description: 'Evaluate resource utilization, employee productivity, team velocity, overtime, and turnover.',
    color: '#1e3a5f',
  },
  quality: {
    id: 'quality',
    label: 'Quality & Testing Performance',
    shortLabel: 'Quality & Testing',
    description: 'Measure defect density, resolution time, first pass yield, rework rate, and test pass rate.',
    color: '#1e3a5f',
  },
  'customer-business': {
    id: 'customer-business',
    label: 'Business & Delivery Performance',
    shortLabel: 'Business & Delivery',
    description: 'Assess CSAT, Net Promoter Score, requirements completion, project ROI, and delivery success.',
    color: '#1e3a5f',
  },
};

export function safeDiv(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  const res = numerator / denominator;
  return Number.isFinite(res) ? res : null;
}

export function formatKPIValue(value: number | null, unit: KPIUnit): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  switch (unit) {
    case '%':
      return `${value.toFixed(1)}%`;
    case '$': {
      const sign = value < 0 ? '-' : '';
      return `${sign}₹${Math.abs(Math.round(value)).toLocaleString('en-IN')}`;
    }
    case 'ratio':
      return value.toFixed(2);
    case 'hrs':
      return `${value.toFixed(1)} hrs`;
    case 'pts':
      return `${Math.round(value)} pts`;
    case 'defects/KLOC':
      return `${value.toFixed(2)} /KLOC`;
    case 'score':
      return value.toFixed(1);
    case 'work/hr':
      return `${value.toFixed(2)} u/hr`;
  }
}

function evaluateStatus(
  value: number | null,
  target: number,
  direction: KPIDirection
): KPIStatus {
  if (value === null || !Number.isFinite(value)) return 'No Data';

  if (direction === 'higher-better') {
    if (value >= target) return 'On Track';
    const ratio = target !== 0 ? value / target : 0;
    return ratio >= 0.85 ? 'At Risk' : 'Critical';
  }

  if (direction === 'lower-better') {
    if (value <= target) return 'On Track';
    const ratio = target !== 0 ? value / target : 2;
    return ratio <= 1.25 ? 'At Risk' : 'Critical';
  }

  // above-zero: >= target (0) is On Track; slightly negative is At Risk; deeply negative is Critical
  if (value >= target) return 'On Track';
  return value >= -25000 ? 'At Risk' : 'Critical';
}

function buildTrend(current: number | null, previous: number | null, seedFactor: number): { label: string; value: number }[] {
  const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const cur = current ?? 0;
  const prev = previous ?? cur;
  return months.map((label, idx) => {
    if (idx === months.length - 1) return { label, value: Number(cur.toFixed(2)) };
    if (idx === months.length - 2) return { label, value: Number(prev.toFixed(2)) };
    const progress = idx / (months.length - 2);
    const wave = Math.sin((idx + 1) * seedFactor) * (Math.abs(cur) * 0.04 + 0.5);
    const base = prev * (0.88 + 0.12 * progress) + wave;
    return { label, value: Number(base.toFixed(2)) };
  });
}

export function getFilteredData(
  projects: Project[],
  tasks: Task[],
  filters: Pick<FilterState, 'projectId' | 'manager' | 'search'>
) {
  const q = filters.search.trim().toLowerCase();
  const filteredProjects = projects.filter((p) => {
    if (filters.projectId !== 'all' && p.id !== filters.projectId) return false;
    if (filters.manager !== 'all' && p.manager !== filters.manager) return false;
    if (q) {
      const matchProj =
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.manager.toLowerCase().includes(q);
      if (!matchProj) return false;
    }
    return true;
  });

  const projectIds = new Set(filteredProjects.map((p) => p.id));
  const filteredTasks = tasks.filter((t) => projectIds.has(t.projectId));

  return { filteredProjects, filteredTasks };
}

export function computeOverviewSummary(projects: Project[], tasks: Task[]): OverviewSummary {
  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === 'In Progress').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const delayedProjects = projects.filter((p) => p.status === 'Delayed').length;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overallCompletionPct = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const totalBudget = projects.reduce((sum, p) => sum + p.budget, 0);
  const actualSpent = projects.reduce((sum, p) => sum + p.actualCost, 0);

  const totalEstHours = tasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
  const totalActualHours = tasks.reduce((sum, t) => sum + (t.actualHours || 0), 0);
  const avgTeamProductivity =
    totalActualHours > 0 ? (totalEstHours / totalActualHours) * 100 : 0;

  return {
    totalProjects,
    activeProjects,
    completedProjects,
    delayedProjects,
    overallCompletionPct,
    totalBudget,
    actualSpent,
    avgTeamProductivity,
  };
}

export function getProjectCompletionPct(projectId: string, tasks: Task[]): number {
  const projTasks = tasks.filter((t) => t.projectId === projectId);
  if (projTasks.length === 0) return 0;
  const completed = projTasks.filter((t) => t.status === 'Completed').length;
  return (completed / projTasks.length) * 100;
}

export function computeAllKPIs(
  projects: Project[],
  tasks: Task[],
  configs: KPIConfig[]
): KPIComputed[] {
  const cfgMap = new Map(configs.map((c) => [c.id, c]));
  const getCfg = (id: number, fallbackTarget: number): KPIConfig =>
    cfgMap.get(id) ?? { id, target: fallbackTarget, reportingPeriod: 'Monthly' };

  const nowStr = new Date().toISOString().slice(0, 10);

  // Task aggregates
  const totalTasks = tasks.length;
  const completedTasksList = tasks.filter((t) => t.status === 'Completed');
  const completedTasks = completedTasksList.length;
  const inProgressTasks = tasks.filter(
    (t) => t.status === 'In Progress' || t.status === 'Under Review'
  ).length;
  const pendingTasks = tasks.filter(
    (t) => t.status === 'Pending' || t.status === 'Not Started' || t.status === 'Blocked'
  ).length;
  const tasksOnTime = completedTasksList.filter(
    (t) => t.completionDate && t.dueDate && t.completionDate <= t.dueDate
  ).length;
  const totalTaskActualHours = tasks.reduce((s, t) => s + Math.max(0, t.actualHours), 0);
  const totalTaskEstimatedHours = tasks.reduce((s, t) => s + Math.max(0, t.estimatedHours), 0);

  // Project aggregates
  const totalBudget = projects.reduce((s, p) => s + Math.max(0, p.budget), 0);
  const totalPlannedCost = projects.reduce((s, p) => s + Math.max(0, p.plannedCost), 0);
  const totalActualCost = projects.reduce((s, p) => s + Math.max(0, p.actualCost), 0);
  const totalPV = projects.reduce((s, p) => s + Math.max(0, p.plannedValue), 0);
  const totalEV = projects.reduce((s, p) => s + Math.max(0, p.earnedValue), 0);
  const totalBenefits = projects.reduce((s, p) => s + Math.max(0, p.financialBenefits), 0);

  const milestonesTotal = projects.reduce((s, p) => s + Math.max(0, p.milestonesTotal), 0);
  const milestonesCompleted = projects.reduce((s, p) => s + Math.max(0, p.milestonesCompleted), 0);

  const availableHours = projects.reduce((s, p) => s + Math.max(0, p.availableHours), 0);
  const overtimeHours = projects.reduce((s, p) => s + Math.max(0, p.overtimeHours), 0);
  const employeesAvg = projects.reduce((s, p) => s + Math.max(0, p.employeesAvg), 0);
  const employeesLeft = projects.reduce((s, p) => s + Math.max(0, p.employeesLeft), 0);
  const storyPoints = projects.reduce((s, p) => s + Math.max(0, p.storyPointsCompleted), 0);

  // Actual working hours combines task actual hours if tasks exist, else fallback
  const actualWorkingHours = totalTaskActualHours > 0 ? totalTaskActualHours : availableHours * 0.82;
  const totalWorkingHours = actualWorkingHours + overtimeHours;

  // Quality aggregates
  const defectsTotal = projects.reduce((s, p) => s + Math.max(0, p.defectsTotal), 0);
  const defectsFixed = projects.reduce((s, p) => s + Math.max(0, p.defectsFixed), 0);
  const defectResolutionHours = projects.reduce((s, p) => s + Math.max(0, p.defectResolutionHours), 0);
  const softwareSizeKloc = projects.reduce((s, p) => s + Math.max(0, p.softwareSizeKloc), 0);
  const itemsTested = projects.reduce((s, p) => s + Math.max(0, p.itemsTested), 0);
  const itemsPassedFirstTime = projects.reduce((s, p) => s + Math.max(0, p.itemsPassedFirstTime), 0);
  const reworkHours = projects.reduce((s, p) => s + Math.max(0, p.reworkHours), 0);
  const testCasesExecuted = projects.reduce((s, p) => s + Math.max(0, p.testCasesExecuted), 0);
  const testCasesPassed = projects.reduce((s, p) => s + Math.max(0, p.testCasesPassed), 0);

  // Customer & Business aggregates
  const csatResponses = projects.reduce((s, p) => s + Math.max(0, p.csatResponses), 0);
  const csatSatisfied = projects.reduce((s, p) => s + Math.max(0, p.csatSatisfied), 0);
  const avgPromoters =
    projects.length > 0
      ? projects.reduce((s, p) => s + p.npsPromotersPct, 0) / projects.length
      : 0;
  const avgDetractors =
    projects.length > 0
      ? projects.reduce((s, p) => s + p.npsDetractorsPct, 0) / projects.length
      : 0;
  const requirementsTotal = projects.reduce((s, p) => s + Math.max(0, p.requirementsTotal), 0);
  const requirementsCompleted = projects.reduce((s, p) => s + Math.max(0, p.requirementsCompleted), 0);

  const completedProjectsList = projects.filter((p) => p.status === 'Completed');
  const completedProjectsCount = completedProjectsList.length;
  const successfullyDeliveredCount = completedProjectsList.filter((p) => p.deliveredSuccessfully).length;

  // Derived KPI values
  const completionPct = safeDiv(completedTasks, totalTasks);
  const kpi1 = completionPct !== null ? completionPct * 100 : null;

  const onTimeRatio = safeDiv(tasksOnTime, completedTasks);
  const kpi2 = onTimeRatio !== null ? onTimeRatio * 100 : null;

  const kpi3 = projects.length > 0 ? totalEV - totalPV : null; // SV = EV - PV
  const kpi4 = safeDiv(totalEV, totalPV); // SPI = EV / PV

  const milestoneRatio = safeDiv(milestonesCompleted, milestonesTotal);
  const kpi5 = milestoneRatio !== null ? milestoneRatio * 100 : null;

  const kpi6 = projects.length > 0 ? totalActualCost - totalPlannedCost : null; // Budget Variance = Actual Cost - Planned Cost
  const kpi7 = safeDiv(totalEV, totalActualCost); // CPI = EV / Actual Cost
  const kpi8 = projects.length > 0 ? totalEV - totalActualCost : null; // CV = EV - Actual Cost
  const kpi9 = kpi7 !== null && kpi7 > 0 ? safeDiv(totalBudget, kpi7) : null; // EAC = BAC / CPI
  const budgetUtilRatio = safeDiv(totalActualCost, totalBudget);
  const kpi10 = budgetUtilRatio !== null ? budgetUtilRatio * 100 : null;

  const resUtilRatio = safeDiv(actualWorkingHours, availableHours);
  const kpi11 = resUtilRatio !== null ? resUtilRatio * 100 : null;

  // Employee Productivity = Work Completed / Time Taken (Completed estimated work units / actual hours)
  const completedWorkUnits = completedTasksList.reduce((s, t) => s + Math.max(1, t.estimatedHours), 0);
  const completedTimeTaken = completedTasksList.reduce((s, t) => s + Math.max(0, t.actualHours), 0);
  const kpi12 = safeDiv(completedWorkUnits, completedTimeTaken);

  const kpi13 = projects.length > 0 ? storyPoints : null; // Team Velocity
  const overtimeRatio = safeDiv(overtimeHours, totalWorkingHours);
  const kpi14 = overtimeRatio !== null ? overtimeRatio * 100 : null;
  const turnoverRatio = safeDiv(employeesLeft, employeesAvg);
  const kpi15 = turnoverRatio !== null ? turnoverRatio * 100 : null;

  const kpi16 = safeDiv(defectsTotal, softwareSizeKloc);
  const kpi17 = safeDiv(defectResolutionHours, defectsFixed);
  const fpyRatio = safeDiv(itemsPassedFirstTime, itemsTested);
  const kpi18 = fpyRatio !== null ? fpyRatio * 100 : null;
  const reworkRatio = safeDiv(reworkHours, totalWorkingHours);
  const kpi19 = reworkRatio !== null ? reworkRatio * 100 : null;
  const testPassRatio = safeDiv(testCasesPassed, testCasesExecuted);
  const kpi20 = testPassRatio !== null ? testPassRatio * 100 : null;

  const csatRatio = safeDiv(csatSatisfied, csatResponses);
  const kpi21 = csatRatio !== null ? csatRatio * 100 : null;
  const kpi22 = projects.length > 0 ? avgPromoters - avgDetractors : null;
  const reqRatio = safeDiv(requirementsCompleted, requirementsTotal);
  const kpi23 = reqRatio !== null ? reqRatio * 100 : null;
  const roiRatio = safeDiv(totalBenefits - totalActualCost, totalActualCost);
  const kpi24 = roiRatio !== null ? roiRatio * 100 : null;
  const deliveryRatio = safeDiv(successfullyDeliveredCount, completedProjectsCount);
  const kpi25 = deliveryRatio !== null ? deliveryRatio * 100 : null;

  const makeKPI = (
    id: number,
    key: string,
    name: string,
    shortName: string,
    category: KPICategoryId,
    description: string,
    formula: string,
    formulaInputsText: string,
    unit: KPIUnit,
    direction: KPIDirection,
    value: number | null,
    prevDeltaFactor: number,
    breakdown: { label: string; value: string; sublabel?: string }[]
  ): KPIComputed => {
    const cfg = getCfg(id, 0);
    const previousValue =
      value !== null ? Number((value * prevDeltaFactor).toFixed(2)) : null;
    const deltaPercent =
      value !== null && previousValue !== null && previousValue !== 0
        ? ((value - previousValue) / Math.abs(previousValue)) * 100
        : null;

    return {
      id,
      key,
      name,
      shortName,
      category,
      categoryLabel: CATEGORY_META[category].label,
      description,
      formula,
      formulaInputsText,
      unit,
      direction,
      value,
      formattedValue: formatKPIValue(value, unit),
      previousValue,
      formattedPreviousValue: formatKPIValue(previousValue, unit),
      deltaPercent,
      target: cfg.target,
      formattedTarget: formatKPIValue(cfg.target, unit),
      reportingPeriod: cfg.reportingPeriod,
      status: evaluateStatus(value, cfg.target, direction),
      historicalTrend: buildTrend(value, previousValue, id * 0.7),
      breakdown,
      lastUpdated: nowStr,
    };
  };

  return [
    // A. Time & Schedule
    makeKPI(
      1,
      'project-completion-pct',
      'Project Completion Percentage',
      'Completion %',
      'time-schedule',
      'Percentage of total project tasks that have reached Completed status.',
      '(Completed Tasks / Total Tasks) × 100',
      `${completedTasks} completed / ${totalTasks} total tasks`,
      '%',
      'higher-better',
      kpi1,
      0.92,
      [
        { label: 'Total Tasks', value: `${totalTasks}` },
        { label: 'Completed Tasks', value: `${completedTasks}` },
        { label: 'In-Progress Tasks', value: `${inProgressTasks}` },
        { label: 'Pending Tasks', value: `${pendingTasks}` },
      ]
    ),
    makeKPI(
      2,
      'on-time-completion-rate',
      'On-Time Completion Rate',
      'On-Time Rate',
      'time-schedule',
      'Share of completed tasks finished on or before their scheduled due date.',
      '(Tasks Completed On Time / Total Completed Tasks) × 100',
      `${tasksOnTime} on-time / ${completedTasks} completed tasks`,
      '%',
      'higher-better',
      kpi2,
      0.95,
      [
        { label: 'Tasks Completed On Time', value: `${tasksOnTime}` },
        { label: 'Tasks Completed Late', value: `${Math.max(0, completedTasks - tasksOnTime)}` },
        { label: 'Total Completed Tasks', value: `${completedTasks}` },
        { label: 'Active Pending/WIP', value: `${inProgressTasks + pendingTasks}` },
      ]
    ),
    makeKPI(
      3,
      'schedule-variance',
      'Schedule Variance (SV)',
      'Schedule Variance',
      'time-schedule',
      'Monetary difference between work performed (Earned Value) and work scheduled (Planned Value).',
      'Earned Value (EV) - Planned Value (PV)',
      `₹${Math.round(totalEV).toLocaleString('en-IN')} EV - ₹${Math.round(totalPV).toLocaleString('en-IN')} PV`,
      '$',
      'above-zero',
      kpi3,
      1.15,
      [
        { label: 'Earned Value (EV)', value: formatKPIValue(totalEV, '$') },
        { label: 'Planned Value (PV)', value: formatKPIValue(totalPV, '$') },
        { label: 'Schedule Variance', value: formatKPIValue(kpi3, '$') },
        { label: 'Projects Evaluated', value: `${projects.length}` },
      ]
    ),
    makeKPI(
      4,
      'schedule-performance-index',
      'Schedule Performance Index (SPI)',
      'SPI',
      'time-schedule',
      'Ratio of earned value to planned value measuring schedule efficiency (>= 1.0 is ahead/on schedule).',
      'EV / PV',
      `₹${Math.round(totalEV).toLocaleString('en-IN')} / ₹${Math.round(totalPV).toLocaleString('en-IN')}`,
      'ratio',
      'higher-better',
      kpi4,
      0.96,
      [
        { label: 'Earned Value (EV)', value: formatKPIValue(totalEV, '$') },
        { label: 'Planned Value (PV)', value: formatKPIValue(totalPV, '$') },
        { label: 'SPI Ratio', value: formatKPIValue(kpi4, 'ratio') },
        { label: 'Schedule Health', value: kpi4 !== null && kpi4 >= 1 ? 'Ahead / On Schedule' : 'Behind Schedule' },
      ]
    ),
    makeKPI(
      5,
      'milestone-completion-rate',
      'Milestone Completion Rate',
      'Milestone Rate',
      'time-schedule',
      'Percentage of planned project milestones achieved to date.',
      '(Completed Milestones / Total Milestones) × 100',
      `${milestonesCompleted} completed / ${milestonesTotal} milestones`,
      '%',
      'higher-better',
      kpi5,
      0.89,
      [
        { label: 'Completed Milestones', value: `${milestonesCompleted}` },
        { label: 'Remaining Milestones', value: `${Math.max(0, milestonesTotal - milestonesCompleted)}` },
        { label: 'Total Milestones', value: `${milestonesTotal}` },
        { label: 'Completion Rate', value: formatKPIValue(kpi5, '%') },
      ]
    ),

    // B. Cost & Budget
    makeKPI(
      6,
      'budget-variance',
      'Budget Variance',
      'Budget Variance',
      'cost-budget',
      'Difference between actual cost incurred and planned cost (negative indicates under-budget savings).',
      'Actual Cost - Planned Cost',
      `₹${Math.round(totalActualCost).toLocaleString('en-IN')} - ₹${Math.round(totalPlannedCost).toLocaleString('en-IN')}`,
      '$',
      'lower-better',
      kpi6,
      1.1,
      [
        { label: 'Actual Cost', value: formatKPIValue(totalActualCost, '$') },
        { label: 'Planned Cost', value: formatKPIValue(totalPlannedCost, '$') },
        { label: 'Variance', value: formatKPIValue(kpi6, '$') },
        { label: 'Total Portfolio Budget', value: formatKPIValue(totalBudget, '$') },
      ]
    ),
    makeKPI(
      7,
      'cost-performance-index',
      'Cost Performance Index (CPI)',
      'CPI',
      'cost-budget',
      'Cost efficiency ratio of earned value to actual cost (>= 1.0 indicates under-budget performance).',
      'EV / Actual Cost',
      `₹${Math.round(totalEV).toLocaleString('en-IN')} / ₹${Math.round(totalActualCost).toLocaleString('en-IN')}`,
      'ratio',
      'higher-better',
      kpi7,
      0.97,
      [
        { label: 'Earned Value (EV)', value: formatKPIValue(totalEV, '$') },
        { label: 'Actual Cost (AC)', value: formatKPIValue(totalActualCost, '$') },
        { label: 'CPI Ratio', value: formatKPIValue(kpi7, 'ratio') },
        { label: 'Cost Efficiency', value: kpi7 !== null && kpi7 >= 1 ? 'Under Budget' : 'Over Budget' },
      ]
    ),
    makeKPI(
      8,
      'cost-variance',
      'Cost Variance (CV)',
      'Cost Variance',
      'cost-budget',
      'Difference between earned value and actual cost (positive means under budget).',
      'EV - Actual Cost',
      `₹${Math.round(totalEV).toLocaleString('en-IN')} - ₹${Math.round(totalActualCost).toLocaleString('en-IN')}`,
      '$',
      'above-zero',
      kpi8,
      0.9,
      [
        { label: 'Earned Value (EV)', value: formatKPIValue(totalEV, '$') },
        { label: 'Actual Cost (AC)', value: formatKPIValue(totalActualCost, '$') },
        { label: 'Cost Variance (CV)', value: formatKPIValue(kpi8, '$') },
        { label: 'Budget Remaining', value: formatKPIValue(totalBudget - totalActualCost, '$') },
      ]
    ),
    makeKPI(
      9,
      'estimate-at-completion',
      'Estimate at Completion (EAC)',
      'EAC',
      'cost-budget',
      'Projected total cost of the portfolio at completion based on current CPI.',
      'Budget at Completion / CPI',
      `₹${Math.round(totalBudget).toLocaleString('en-IN')} / ${kpi7 !== null ? kpi7.toFixed(2) : 'N/A'}`,
      '$',
      'lower-better',
      kpi9,
      1.03,
      [
        { label: 'Budget at Completion (BAC)', value: formatKPIValue(totalBudget, '$') },
        { label: 'Current CPI', value: formatKPIValue(kpi7, 'ratio') },
        { label: 'Estimate at Completion', value: formatKPIValue(kpi9, '$') },
        { label: 'Projected Variance', value: kpi9 !== null ? formatKPIValue(totalBudget - kpi9, '$') : 'N/A' },
      ]
    ),
    makeKPI(
      10,
      'budget-utilization',
      'Budget Utilization',
      'Budget Util %',
      'cost-budget',
      'Percentage of total allocated project budget spent so far.',
      '(Actual Cost / Total Budget) × 100',
      `₹${Math.round(totalActualCost).toLocaleString('en-IN')} / ₹${Math.round(totalBudget).toLocaleString('en-IN')}`,
      '%',
      'lower-better',
      kpi10,
      0.91,
      [
        { label: 'Actual Cost Spent', value: formatKPIValue(totalActualCost, '$') },
        { label: 'Total Allocated Budget', value: formatKPIValue(totalBudget, '$') },
        { label: 'Remaining Budget', value: formatKPIValue(totalBudget - totalActualCost, '$') },
        { label: 'Utilization Rate', value: formatKPIValue(kpi10, '%') },
      ]
    ),

    // C. Team & Productivity
    makeKPI(
      11,
      'resource-utilization-rate',
      'Resource Utilization Rate',
      'Resource Util %',
      'team-productivity',
      'Percentage of available team working hours actively logged on project tasks.',
      '(Actual Working Hours / Available Working Hours) × 100',
      `${Math.round(actualWorkingHours)} hrs / ${Math.round(availableHours)} hrs`,
      '%',
      'higher-better',
      kpi11,
      0.94,
      [
        { label: 'Actual Working Hours', value: `${Math.round(actualWorkingHours)} hrs` },
        { label: 'Available Working Hours', value: `${Math.round(availableHours)} hrs` },
        { label: 'Estimated Task Hours', value: `${Math.round(totalTaskEstimatedHours)} hrs` },
        { label: 'Utilization Rate', value: formatKPIValue(kpi11, '%') },
      ]
    ),
    makeKPI(
      12,
      'employee-productivity',
      'Employee Productivity',
      'Productivity',
      'team-productivity',
      'Ratio of completed estimated work units to actual hours spent.',
      'Work Completed / Time Taken',
      `${completedWorkUnits} est. hrs / ${completedTimeTaken} actual hrs`,
      'work/hr',
      'higher-better',
      kpi12,
      0.96,
      [
        { label: 'Work Completed (Est. Units)', value: `${completedWorkUnits} hrs` },
        { label: 'Time Taken (Actual)', value: `${completedTimeTaken} hrs` },
        { label: 'Completed Tasks', value: `${completedTasks}` },
        { label: 'Productivity Index', value: formatKPIValue(kpi12, 'work/hr') },
      ]
    ),
    makeKPI(
      13,
      'team-velocity',
      'Team Velocity',
      'Team Velocity',
      'team-productivity',
      'Total agile story points completed across active sprint cycles.',
      'Total Story Points Completed During a Sprint',
      `${storyPoints} story points across ${projects.length} projects`,
      'pts',
      'higher-better',
      kpi13,
      0.93,
      [
        { label: 'Total Story Points', value: `${storyPoints} pts` },
        { label: 'Avg Points / Project', value: projects.length ? `${(storyPoints / projects.length).toFixed(1)} pts` : 'N/A' },
        { label: 'Active Projects', value: `${projects.filter((p) => p.status === 'In Progress').length}` },
        { label: 'Team Headcount', value: `${employeesAvg}` },
      ]
    ),
    makeKPI(
      14,
      'overtime-rate',
      'Overtime Rate',
      'Overtime Rate',
      'team-productivity',
      'Proportion of total working hours spent in overtime.',
      '(Overtime Hours / Total Working Hours) × 100',
      `${Math.round(overtimeHours)} overtime / ${Math.round(totalWorkingHours)} total hrs`,
      '%',
      'lower-better',
      kpi14,
      1.08,
      [
        { label: 'Overtime Hours', value: `${Math.round(overtimeHours)} hrs` },
        { label: 'Regular Working Hours', value: `${Math.round(actualWorkingHours)} hrs` },
        { label: 'Total Working Hours', value: `${Math.round(totalWorkingHours)} hrs` },
        { label: 'Overtime Share', value: formatKPIValue(kpi14, '%') },
      ]
    ),
    makeKPI(
      15,
      'employee-turnover-rate',
      'Employee Turnover Rate',
      'Turnover Rate',
      'team-productivity',
      'Percentage of team members who departed relative to average team size.',
      '(Employees Who Left / Average Number of Employees) × 100',
      `${employeesLeft} left / ${employeesAvg} avg employees`,
      '%',
      'lower-better',
      kpi15,
      1.0,
      [
        { label: 'Employees Who Left', value: `${employeesLeft}` },
        { label: 'Average Team Size', value: `${employeesAvg}` },
        { label: 'Retention Rate', value: kpi15 !== null ? `${(100 - kpi15).toFixed(1)}%` : 'N/A' },
        { label: 'Turnover Rate', value: formatKPIValue(kpi15, '%') },
      ]
    ),

    // D. Quality
    makeKPI(
      16,
      'defect-density',
      'Defect Density',
      'Defect Density',
      'quality',
      'Number of confirmed software defects per thousand lines of code (KLOC).',
      'Total Defects / Software Size',
      `${defectsTotal} defects / ${softwareSizeKloc} KLOC`,
      'defects/KLOC',
      'lower-better',
      kpi16,
      1.07,
      [
        { label: 'Total Defects', value: `${defectsTotal}` },
        { label: 'Defects Fixed', value: `${defectsFixed}` },
        { label: 'Open Defects', value: `${Math.max(0, defectsTotal - defectsFixed)}` },
        { label: 'Software Size', value: `${softwareSizeKloc} KLOC` },
      ]
    ),
    makeKPI(
      17,
      'defect-resolution-time',
      'Defect Resolution Time',
      'Resolution Time',
      'quality',
      'Average engineering hours required to triage and resolve a single defect.',
      'Total Time Taken to Fix Defects / Total Defects Fixed',
      `${defectResolutionHours} hrs / ${defectsFixed} fixed defects`,
      'hrs',
      'lower-better',
      kpi17,
      1.05,
      [
        { label: 'Total Fix Hours', value: `${defectResolutionHours} hrs` },
        { label: 'Defects Fixed', value: `${defectsFixed}` },
        { label: 'Avg Resolution Time', value: formatKPIValue(kpi17, 'hrs') },
        { label: 'Remaining Open', value: `${Math.max(0, defectsTotal - defectsFixed)}` },
      ]
    ),
    makeKPI(
      18,
      'first-pass-yield',
      'First Pass Yield (FPY)',
      'First Pass Yield',
      'quality',
      'Percentage of deliverables passing QA inspection on the first attempt without rework.',
      '(Items Passed First Time / Total Items Tested) × 100',
      `${itemsPassedFirstTime} passed / ${itemsTested} tested`,
      '%',
      'higher-better',
      kpi18,
      0.97,
      [
        { label: 'Items Passed First Time', value: `${itemsPassedFirstTime}` },
        { label: 'Items Requiring Rework', value: `${Math.max(0, itemsTested - itemsPassedFirstTime)}` },
        { label: 'Total Items Tested', value: `${itemsTested}` },
        { label: 'FPY %', value: formatKPIValue(kpi18, '%') },
      ]
    ),
    makeKPI(
      19,
      'rework-percentage',
      'Rework Percentage',
      'Rework %',
      'quality',
      'Share of total project working hours consumed by fixing defects and rework.',
      '(Rework Hours / Total Project Working Hours) × 100',
      `${reworkHours} rework hrs / ${Math.round(totalWorkingHours)} total hrs`,
      '%',
      'lower-better',
      kpi19,
      1.06,
      [
        { label: 'Rework Hours', value: `${reworkHours} hrs` },
        { label: 'Total Working Hours', value: `${Math.round(totalWorkingHours)} hrs` },
        { label: 'Productive First-Time Hrs', value: `${Math.max(0, Math.round(totalWorkingHours - reworkHours))} hrs` },
        { label: 'Rework Rate', value: formatKPIValue(kpi19, '%') },
      ]
    ),
    makeKPI(
      20,
      'test-pass-rate',
      'Test Pass Rate',
      'Test Pass Rate',
      'quality',
      'Percentage of executed automated and manual test cases that passed.',
      '(Passed Test Cases / Total Executed Test Cases) × 100',
      `${testCasesPassed} passed / ${testCasesExecuted} executed`,
      '%',
      'higher-better',
      kpi20,
      0.98,
      [
        { label: 'Passed Test Cases', value: `${testCasesPassed}` },
        { label: 'Failed Test Cases', value: `${Math.max(0, testCasesExecuted - testCasesPassed)}` },
        { label: 'Total Executed', value: `${testCasesExecuted}` },
        { label: 'Pass Rate', value: formatKPIValue(kpi20, '%') },
      ]
    ),

    // E. Customer & Business
    makeKPI(
      21,
      'customer-satisfaction-score',
      'Customer Satisfaction Score (CSAT)',
      'CSAT',
      'customer-business',
      'Percentage of stakeholder and customer survey responses rated satisfied or above.',
      '(Satisfied Responses / Total Responses) × 100',
      `${csatSatisfied} satisfied / ${csatResponses} responses`,
      '%',
      'higher-better',
      kpi21,
      0.96,
      [
        { label: 'Satisfied Responses', value: `${csatSatisfied}` },
        { label: 'Neutral / Dissatisfied', value: `${Math.max(0, csatResponses - csatSatisfied)}` },
        { label: 'Total Survey Responses', value: `${csatResponses}` },
        { label: 'CSAT Score', value: formatKPIValue(kpi21, '%') },
      ]
    ),
    makeKPI(
      22,
      'net-promoter-score',
      'Net Promoter Score (NPS)',
      'NPS',
      'customer-business',
      'Net loyalty index calculated as Promoters percentage minus Detractors percentage.',
      'Percentage of Promoters - Percentage of Detractors',
      `${avgPromoters.toFixed(1)}% Promoters - ${avgDetractors.toFixed(1)}% Detractors`,
      'score',
      'higher-better',
      kpi22,
      0.93,
      [
        { label: 'Promoters (%)', value: `${avgPromoters.toFixed(1)}%` },
        { label: 'Passives (%)', value: `${Math.max(0, 100 - avgPromoters - avgDetractors).toFixed(1)}%` },
        { label: 'Detractors (%)', value: `${avgDetractors.toFixed(1)}%` },
        { label: 'Net Promoter Score', value: formatKPIValue(kpi22, 'score') },
      ]
    ),
    makeKPI(
      23,
      'requirements-completion-rate',
      'Requirements Completion Rate',
      'Requirements %',
      'customer-business',
      'Percentage of signed-off business requirements delivered and verified.',
      '(Completed Requirements / Total Requirements) × 100',
      `${requirementsCompleted} completed / ${requirementsTotal} requirements`,
      '%',
      'higher-better',
      kpi23,
      0.9,
      [
        { label: 'Completed Requirements', value: `${requirementsCompleted}` },
        { label: 'Remaining Requirements', value: `${Math.max(0, requirementsTotal - requirementsCompleted)}` },
        { label: 'Total Requirements', value: `${requirementsTotal}` },
        { label: 'Completion Rate', value: formatKPIValue(kpi23, '%') },
      ]
    ),
    makeKPI(
      24,
      'project-roi',
      'Project ROI',
      'Project ROI',
      'customer-business',
      'Net financial return percentage generated relative to total project cost.',
      '((Financial Benefits - Project Cost) / Project Cost) × 100',
      `((₹${Math.round(totalBenefits).toLocaleString('en-IN')} - ₹${Math.round(totalActualCost).toLocaleString('en-IN')}) / ₹${Math.round(totalActualCost).toLocaleString('en-IN')}) × 100`,
      '%',
      'higher-better',
      kpi24,
      0.91,
      [
        { label: 'Financial Benefits', value: formatKPIValue(totalBenefits, '$') },
        { label: 'Project Cost (Actual)', value: formatKPIValue(totalActualCost, '$') },
        { label: 'Net Benefit', value: formatKPIValue(totalBenefits - totalActualCost, '$') },
        { label: 'Return on Investment', value: formatKPIValue(kpi24, '%') },
      ]
    ),
    makeKPI(
      25,
      'project-delivery-success-rate',
      'Project Delivery Success Rate',
      'Delivery Success',
      'customer-business',
      'Percentage of completed projects delivered meeting scope, quality, and business objectives.',
      '(Successfully Delivered Projects / Total Completed Projects) × 100',
      `${successfullyDeliveredCount} successful / ${completedProjectsCount} completed projects`,
      '%',
      'higher-better',
      kpi25,
      0.98,
      [
        { label: 'Successfully Delivered', value: `${successfullyDeliveredCount}` },
        { label: 'Completed Projects', value: `${completedProjectsCount}` },
        { label: 'In-Flight Projects', value: `${projects.length - completedProjectsCount}` },
        { label: 'Success Rate', value: formatKPIValue(kpi25, '%') },
      ]
    ),
  ];
}

export function generateAlerts(
  projects: Project[],
  tasks: Task[],
  kpis: KPIComputed[],
  thresholds: AlertThresholds
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  projects.forEach((p) => {
    if (p.status === 'Delayed') {
      alerts.push({
        id: `alert-delayed-${p.id}`,
        title: `Project Delayed: ${p.name}`,
        message: `${p.code} managed by ${p.manager} is currently marked Delayed. Earned value lags planned value by ${formatKPIValue(p.plannedValue - p.earnedValue, '$')}.`,
        severity: 'Critical',
        category: 'Schedule',
        projectId: p.id,
        timestamp: todayStr,
      });
    }

    if (p.status !== 'Completed' && p.endDate) {
      const diffDays = Math.ceil(
        (new Date(p.endDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diffDays >= 0 && diffDays <= thresholds.deadlineWarningDays) {
        const comp = getProjectCompletionPct(p.id, tasks);
        alerts.push({
          id: `alert-deadline-${p.id}`,
          title: `Approaching Deadline: ${p.name}`,
          message: `Due in ${diffDays} day(s) (${p.endDate}). Current task completion is ${comp.toFixed(0)}%.`,
          severity: comp < 80 ? 'Warning' : 'Information',
          category: 'Deadlines',
          projectId: p.id,
          timestamp: todayStr,
        });
      }
    }

    const util = safeDiv(p.actualCost, p.budget);
    if (util !== null && util * 100 > thresholds.budgetUtilizationLimitPct) {
      alerts.push({
        id: `alert-budget-${p.id}`,
        title: `Budget Utilization Exceeded: ${p.name}`,
        message: `Budget utilization is ${(util * 100).toFixed(1)}%, exceeding the ${thresholds.budgetUtilizationLimitPct}% limit.`,
        severity: util * 100 > 100 ? 'Critical' : 'Warning',
        category: 'Budget',
        projectId: p.id,
        kpiId: 10,
        timestamp: todayStr,
      });
    }

    const spi = safeDiv(p.earnedValue, p.plannedValue);
    if (spi !== null && spi < thresholds.scheduleBehindSpi && p.status !== 'Not Started') {
      alerts.push({
        id: `alert-spi-${p.id}`,
        title: `Behind Schedule (SPI ${spi.toFixed(2)}): ${p.name}`,
        message: `Schedule Performance Index is ${spi.toFixed(2)}, below threshold ${thresholds.scheduleBehindSpi.toFixed(2)}.`,
        severity: 'Warning',
        category: 'Schedule',
        projectId: p.id,
        kpiId: 4,
        timestamp: todayStr,
      });
    }

    const tpr = safeDiv(p.testCasesPassed, p.testCasesExecuted);
    if (tpr !== null && tpr * 100 < thresholds.testPassRateMinPct) {
      alerts.push({
        id: `alert-tpr-${p.id}`,
        title: `Test Pass Rate Below Target: ${p.name}`,
        message: `Test pass rate is ${(tpr * 100).toFixed(1)}%, below minimum ${thresholds.testPassRateMinPct}%.`,
        severity: 'Critical',
        category: 'Quality',
        projectId: p.id,
        kpiId: 20,
        timestamp: todayStr,
      });
    }

    const dd = safeDiv(p.defectsTotal, p.softwareSizeKloc);
    if (dd !== null && dd > thresholds.defectDensityMax) {
      alerts.push({
        id: `alert-dd-${p.id}`,
        title: `High Defect Density: ${p.name}`,
        message: `Defect density is ${dd.toFixed(2)} defects/KLOC, exceeding threshold ${thresholds.defectDensityMax}.`,
        severity: 'Warning',
        category: 'Quality',
        projectId: p.id,
        kpiId: 16,
        timestamp: todayStr,
      });
    }

    const csat = safeDiv(p.csatSatisfied, p.csatResponses);
    if (csat !== null && csat * 100 < thresholds.csatMinPct) {
      alerts.push({
        id: `alert-csat-${p.id}`,
        title: `Customer Satisfaction Drop: ${p.name}`,
        message: `CSAT is ${(csat * 100).toFixed(1)}%, below target ${thresholds.csatMinPct}%.`,
        severity: 'Warning',
        category: 'Customer',
        projectId: p.id,
        kpiId: 21,
        timestamp: todayStr,
      });
    }
  });

  // Add positive Success summary if any KPIs are On Track
  const onTrackCount = kpis.filter((k) => k.status === 'On Track').length;
  if (onTrackCount > 0) {
    alerts.push({
      id: 'alert-success-summary',
      title: `${onTrackCount} of ${kpis.length} KPIs On Track`,
      message: `Portfolio health check completed. ${onTrackCount} KPIs meet or exceed configured targets.`,
      severity: 'Success',
      category: 'Portfolio',
      timestamp: todayStr,
    });
  }

  const order: Record<string, number> = { Critical: 0, Warning: 1, Information: 2, Success: 3 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export interface TeamLeadPerfRow {
  name: string;
  projectsManaged: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionPct: number | null;
  onTimePct: number | null;
  status: KPIStatus;
}

export interface EmployeePerfRow {
  name: string;
  department: string;
  assignedProjects: string[];
  totalAssigned: number;
  completed: number;
  inProgress: number;
  pending: number;
  overdue: number;
  completionPct: number | null;
}

export interface WorkforceEmployeeDetail {
  employeeId: string;
  name: string;
  designation: string;
  department: string;
  assignedProjects: string[];
  teamLead: string;
  availabilityStatus: 'Available' | 'Assigned';
}

export interface WorkforceDistribution {
  totalEmployees: number;
  employeesOnProjects: number;
  employeesOnBench: number;
  onProjectsPct: number;
  benchPct: number;
  workingList: WorkforceEmployeeDetail[];
  benchList: WorkforceEmployeeDetail[];
}

function getProjectTeamLeaderName(p: Project): string {
  return (
    p.teamLeader?.trim() ||
    p.teamMembers.find((m) => m.trim() && m !== p.manager) ||
    p.manager
  );
}

function inferDepartment(projectName: string): string {
  const n = projectName.toLowerCase();
  if (n.includes('security') || n.includes('zero-trust')) return 'Security';
  if (n.includes('ai') || n.includes('data') || n.includes('analytics')) return 'Data & AI';
  if (n.includes('mobile')) return 'Mobile Engineering';
  if (n.includes('cloud') || n.includes('erp')) return 'Cloud Platform';
  return 'Product Engineering';
}

export function computeTeamLeadPerformance(
  projects: Project[],
  tasks: Task[],
  scopeTeamLeadName?: string
): TeamLeadPerfRow[] {
  const today = new Date().toISOString().slice(0, 10);
  const byLead = new Map<string, Project[]>();

  projects.forEach((p) => {
    const tl = getProjectTeamLeaderName(p);
    if (scopeTeamLeadName && tl !== scopeTeamLeadName) return;
    const list = byLead.get(tl) ?? [];
    list.push(p);
    byLead.set(tl, list);
  });

  return Array.from(byLead.entries())
    .map(([name, leadProjects]) => {
      const projIds = new Set(leadProjects.map((p) => p.id));
      const leadTasks = tasks.filter((t) => projIds.has(t.projectId));
      const totalTasks = leadTasks.length;
      const completedList = leadTasks.filter((t) => t.status === 'Completed');
      const completedTasks = completedList.length;
      const onTimeCompleted = completedList.filter(
        (t) => t.completionDate && t.dueDate && t.completionDate <= t.dueDate
      ).length;
      const onTimePct = completedTasks > 0 ? (onTimeCompleted / completedTasks) * 100 : null;
      const pendingTasks = leadTasks.filter(
        (t) => t.status === 'Pending' || t.status === 'Not Started' || t.status === 'Blocked'
      ).length;
      const overdueTasks = leadTasks.filter(
        (t) => t.status !== 'Completed' && Boolean(t.dueDate && t.dueDate < today)
      ).length;
      const completionPct = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : null;

      let status: KPIStatus = 'No Data';
      if (completionPct !== null) {
        if (overdueTasks >= 2 || completionPct < 50) status = 'Critical';
        else if (overdueTasks === 1 || completionPct < 75) status = 'At Risk';
        else status = 'On Track';
      }

      return {
        name,
        projectsManaged: leadProjects.length,
        totalTasks,
        completedTasks,
        pendingTasks,
        overdueTasks,
        completionPct,
        onTimePct,
        status,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function computeEmployeePerformance(
  projects: Project[],
  tasks: Task[],
  scopeTeamLeadName?: string
): EmployeePerfRow[] {
  const today = new Date().toISOString().slice(0, 10);
  const scopedProjects = scopeTeamLeadName
    ? projects.filter((p) => getProjectTeamLeaderName(p) === scopeTeamLeadName)
    : projects;
  const scopedIds = new Set(scopedProjects.map((p) => p.id));
  const managersAndLeads = new Set<string>();
  projects.forEach((p) => {
    if (p.manager) managersAndLeads.add(p.manager);
    const tl = getProjectTeamLeaderName(p);
    if (tl) managersAndLeads.add(tl);
  });

  const empMap = new Map<string, { projects: Set<string>; dept: string }>();
  scopedProjects.forEach((p) => {
    p.teamMembers.forEach((m) => {
      const clean = m.trim();
      if (!clean || managersAndLeads.has(clean)) return;
      const cur = empMap.get(clean) ?? { projects: new Set<string>(), dept: inferDepartment(p.name) };
      cur.projects.add(p.code);
      empMap.set(clean, cur);
    });
  });

  tasks
    .filter((t) => scopedIds.has(t.projectId))
    .forEach((t) => {
      const clean = t.assignedEmployee.trim();
      if (!clean || managersAndLeads.has(clean)) return;
      const proj = scopedProjects.find((p) => p.id === t.projectId);
      const cur = empMap.get(clean) ?? {
        projects: new Set<string>(),
        dept: proj ? inferDepartment(proj.name) : 'Product Engineering',
      };
      if (proj) cur.projects.add(proj.code);
      empMap.set(clean, cur);
    });

  return Array.from(empMap.entries())
    .map(([name, info]) => {
      const empTasks = tasks.filter(
        (t) => scopedIds.has(t.projectId) && t.assignedEmployee === name
      );
      const totalAssigned = empTasks.length;
      const completed = empTasks.filter((t) => t.status === 'Completed').length;
      const inProgress = empTasks.filter(
        (t) => t.status === 'In Progress' || t.status === 'Under Review'
      ).length;
      const pending = empTasks.filter(
        (t) => t.status === 'Pending' || t.status === 'Not Started' || t.status === 'Blocked'
      ).length;
      const overdue = empTasks.filter(
        (t) => t.status !== 'Completed' && Boolean(t.dueDate && t.dueDate < today)
      ).length;
      const completionPct = totalAssigned > 0 ? (completed / totalAssigned) * 100 : null;

      return {
        name,
        department: info.dept,
        assignedProjects: Array.from(info.projects).sort(),
        totalAssigned,
        completed,
        inProgress,
        pending,
        overdue,
        completionPct,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function computeWorkforceDistribution(
  projects: Project[],
  tasks: Task[],
  extraActiveEmployees: string[] = []
): WorkforceDistribution {
  const managersAndLeads = new Set<string>();
  projects.forEach((p) => {
    if (p.manager) managersAndLeads.add(p.manager);
    const tl = getProjectTeamLeaderName(p);
    if (tl) managersAndLeads.add(tl);
  });

  const empMeta = new Map<
    string,
    {
      activeProjects: Set<string>;
      teamLeads: Set<string>;
      department: string;
    }
  >();

  const ensureEmp = (name: string, dept = 'Product Engineering') => {
    const existing = empMeta.get(name);
    if (existing) return existing;
    const created = {
      activeProjects: new Set<string>(),
      teamLeads: new Set<string>(),
      department: dept,
    };
    empMeta.set(name, created);
    return created;
  };

  extraActiveEmployees.forEach((name) => {
    const clean = name.trim();
    if (clean && !managersAndLeads.has(clean)) ensureEmp(clean);
  });

  const projectById = new Map(projects.map((p) => [p.id, p]));

  projects.forEach((p) => {
    const isActiveProj = p.status === 'In Progress' || p.status === 'Delayed';
    const tl = getProjectTeamLeaderName(p);
    const dept = inferDepartment(p.name);
    p.teamMembers.forEach((m) => {
      const clean = m.trim();
      if (!clean || managersAndLeads.has(clean)) return;
      const entry = ensureEmp(clean, dept);
      if (isActiveProj) {
        entry.activeProjects.add(`${p.code} – ${p.name}`);
        if (tl) entry.teamLeads.add(tl);
      }
    });
  });

  tasks.forEach((t) => {
    const clean = t.assignedEmployee.trim();
    if (!clean || managersAndLeads.has(clean)) return;
    const proj = projectById.get(t.projectId);
    const entry = ensureEmp(clean, proj ? inferDepartment(proj.name) : 'Product Engineering');
    if (proj && (proj.status === 'In Progress' || proj.status === 'Delayed')) {
      entry.activeProjects.add(`${proj.code} – ${proj.name}`);
      const tl = getProjectTeamLeaderName(proj);
      if (tl) entry.teamLeads.add(tl);
    }
  });

  const sortedNames = Array.from(empMeta.keys()).sort((a, b) => a.localeCompare(b));
  const workingList: WorkforceEmployeeDetail[] = [];
  const benchList: WorkforceEmployeeDetail[] = [];

  sortedNames.forEach((name, idx) => {
    const meta = empMeta.get(name)!;
    const empId = `EMP${String(idx + 1).padStart(3, '0')}`;
    const isWorking = meta.activeProjects.size > 0;
    const detail: WorkforceEmployeeDetail = {
      employeeId: empId,
      name,
      designation: 'Developer',
      department: meta.department,
      assignedProjects: Array.from(meta.activeProjects).sort(),
      teamLead: Array.from(meta.teamLeads).join(', ') || '—',
      availabilityStatus: isWorking ? 'Assigned' : 'Available',
    };
    if (isWorking) {
      workingList.push(detail);
    } else {
      benchList.push(detail);
    }
  });

  const totalEmployees = sortedNames.length;
  const employeesOnProjects = workingList.length;
  const employeesOnBench = benchList.length;
  const onProjectsPct = totalEmployees > 0 ? (employeesOnProjects / totalEmployees) * 100 : 0;
  const benchPct = totalEmployees > 0 ? (employeesOnBench / totalEmployees) * 100 : 0;

  return {
    totalEmployees,
    employeesOnProjects,
    employeesOnBench,
    onProjectsPct,
    benchPct,
    workingList,
    benchList,
  };
}
