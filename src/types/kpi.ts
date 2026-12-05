export type ProjectStatus =
  | 'Not Started'
  | 'In Progress'
  | 'On Hold'
  | 'Completed'
  | 'Delayed';

export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';

export type TaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'Blocked'
  | 'Pending';

export type KPICategoryId =
  | 'time-schedule'
  | 'cost-budget'
  | 'team-productivity'
  | 'quality'
  | 'customer-business';

export type KPIStatus = 'On Track' | 'At Risk' | 'Critical' | 'No Data';

export type ReportingPeriod = 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';

export type AlertSeverity = 'Critical' | 'Warning' | 'Information' | 'Success';

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  manager: string;
  teamLeader?: string;
  teamMembers: string[];
  startDate: string;
  endDate: string;
  priority: Priority;
  status: ProjectStatus;
  // Financial & Earned Value
  budget: number; // BAC - Budget at Completion
  plannedCost: number;
  actualCost: number;
  plannedValue: number; // PV
  earnedValue: number; // EV
  financialBenefits: number;
  // Schedule & Milestones
  milestonesTotal: number;
  milestonesCompleted: number;
  // Team & Productivity
  availableHours: number;
  overtimeHours: number;
  employeesAvg: number;
  employeesLeft: number;
  storyPointsCompleted: number;
  // Quality
  softwareSizeKloc: number;
  defectsTotal: number;
  defectsFixed: number;
  defectResolutionHours: number;
  itemsTested: number;
  itemsPassedFirstTime: number;
  reworkHours: number;
  testCasesExecuted: number;
  testCasesPassed: number;
  // Customer & Business
  csatResponses: number;
  csatSatisfied: number;
  npsPromotersPct: number;
  npsDetractorsPct: number;
  requirementsTotal: number;
  requirementsCompleted: number;
  deliveredSuccessfully: boolean;
}

export interface TaskComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface TaskHistoryEntry {
  id: string;
  actor: string;
  field: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  assignedEmployee: string;
  startDate: string;
  dueDate: string;
  completionDate: string; // '' if not completed
  priority: Priority;
  status: TaskStatus;
  completionPct?: number;
  estimatedHours: number;
  actualHours: number;
  comments?: TaskComment[];
  history?: TaskHistoryEntry[];
}

export interface KPIConfig {
  id: number;
  target: number;
  reportingPeriod: ReportingPeriod;
}

export type KPIUnit = '%' | '$' | 'ratio' | 'hrs' | 'pts' | 'defects/KLOC' | 'score' | 'work/hr';

export type KPIDirection = 'higher-better' | 'lower-better' | 'above-zero';

export interface KPIBreakdownItem {
  label: string;
  value: string;
  sublabel?: string;
}

export interface KPIComputed {
  id: number;
  key: string;
  name: string;
  shortName: string;
  category: KPICategoryId;
  categoryLabel: string;
  description: string;
  formula: string;
  formulaInputsText: string;
  unit: KPIUnit;
  direction: KPIDirection;
  value: number | null;
  formattedValue: string;
  previousValue: number | null;
  formattedPreviousValue: string;
  deltaPercent: number | null;
  target: number;
  formattedTarget: string;
  reportingPeriod: ReportingPeriod;
  status: KPIStatus;
  historicalTrend: { label: string; value: number }[];
  breakdown: KPIBreakdownItem[];
  lastUpdated: string;
}

export interface OverviewSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  delayedProjects: number;
  overallCompletionPct: number;
  totalBudget: number;
  actualSpent: number;
  avgTeamProductivity: number;
}

export interface AlertItem {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  category: string;
  projectId?: string;
  kpiId?: number;
  timestamp: string;
}

export interface FilterState {
  search: string;
  projectId: string; // 'all' or project id
  manager: string; // 'all' or manager name
  category: KPICategoryId | 'all';
  kpiStatus: KPIStatus | 'all';
}

export interface AlertThresholds {
  deadlineWarningDays: number;
  budgetUtilizationLimitPct: number;
  scheduleBehindSpi: number;
  testPassRateMinPct: number;
  defectDensityMax: number;
  csatMinPct: number;
}
