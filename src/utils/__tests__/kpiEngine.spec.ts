import { describe, expect, it } from 'vitest';
import { DEFAULT_KPI_CONFIGS } from '../../data/seedData';
import type { Project, Task } from '../../types/kpi';
import {
  computeAllKPIs,
  computeEmployeePerformance,
  computeTeamLeadPerformance,
  computeWorkforceDistribution,
  safeDiv,
} from '../kpiEngine';

const SAMPLE_PROJECT: Project = {
  id: 'p-test',
  code: 'P1',
  name: 'Test Project',
  description: 'Unit test project',
  manager: 'Tester',
  teamMembers: ['Tester', 'Dev1'],
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  priority: 'High',
  status: 'Completed',
  budget: 100000, // BAC
  plannedCost: 80000,
  actualCost: 50000, // AC
  plannedValue: 80000, // PV
  earnedValue: 100000, // EV
  financialBenefits: 125000,
  milestonesTotal: 10,
  milestonesCompleted: 7,
  availableHours: 200,
  overtimeHours: 20,
  employeesAvg: 10,
  employeesLeft: 2,
  storyPointsCompleted: 55,
  softwareSizeKloc: 10,
  defectsTotal: 15,
  defectsFixed: 10,
  defectResolutionHours: 45,
  itemsTested: 50,
  itemsPassedFirstTime: 40,
  reworkHours: 12,
  testCasesExecuted: 200,
  testCasesPassed: 190,
  csatResponses: 40,
  csatSatisfied: 34,
  npsPromotersPct: 70,
  npsDetractorsPct: 15,
  requirementsTotal: 40,
  requirementsCompleted: 30,
  deliveredSuccessfully: true,
};

const SAMPLE_TASKS: Task[] = [
  {
    id: 't1',
    projectId: 'p-test',
    name: 'Task 1',
    assignedEmployee: 'Dev1',
    startDate: '2026-01-01',
    dueDate: '2026-01-10',
    completionDate: '2026-01-09', // on time
    priority: 'High',
    status: 'Completed',
    estimatedHours: 40,
    actualHours: 50,
  },
  {
    id: 't2',
    projectId: 'p-test',
    name: 'Task 2',
    assignedEmployee: 'Dev1',
    startDate: '2026-01-11',
    dueDate: '2026-01-20',
    completionDate: '2026-01-25', // late
    priority: 'Medium',
    status: 'Completed',
    estimatedHours: 60,
    actualHours: 50,
  },
  {
    id: 't3',
    projectId: 'p-test',
    name: 'Task 3',
    assignedEmployee: 'Dev1',
    startDate: '2026-01-21',
    dueDate: '2026-02-01',
    completionDate: '',
    priority: 'Low',
    status: 'In Progress',
    estimatedHours: 20,
    actualHours: 0,
  },
  {
    id: 't4',
    projectId: 'p-test',
    name: 'Task 4',
    assignedEmployee: 'Dev1',
    startDate: '2026-02-01',
    dueDate: '2026-02-15',
    completionDate: '',
    priority: 'Low',
    status: 'Pending',
    estimatedHours: 20,
    actualHours: 0,
  },
];

describe('kpiEngine — All 25 Project Management KPIs', () => {
  const kpis = computeAllKPIs([SAMPLE_PROJECT], SAMPLE_TASKS, DEFAULT_KPI_CONFIGS);
  const byId = (id: number) => kpis.find((k) => k.id === id)!;

  it('handles safeDiv with zero, negative, and non-finite denominators', () => {
    expect(safeDiv(10, 0)).toBeNull();
    expect(safeDiv(10, -5)).toBeNull();
    expect(safeDiv(NaN, 5)).toBeNull();
    expect(safeDiv(10, Infinity)).toBeNull();
    expect(safeDiv(10, 4)).toBe(2.5);
  });

  // A. Time & Schedule (1-5)
  it('KPI 1: Project Completion Percentage = (Completed / Total) * 100', () => {
    expect(byId(1).value).toBeCloseTo(50, 4); // 2 / 4 * 100
  });
  it('KPI 2: On-Time Completion Rate = (On-Time / Completed) * 100', () => {
    expect(byId(2).value).toBeCloseTo(50, 4); // 1 / 2 * 100
  });
  it('KPI 3: Schedule Variance (SV) = EV - PV', () => {
    expect(byId(3).value).toBe(20000); // 100000 - 80000
  });
  it('KPI 4: Schedule Performance Index (SPI) = EV / PV', () => {
    expect(byId(4).value).toBeCloseTo(1.25, 4); // 100000 / 80000
  });
  it('KPI 5: Milestone Completion Rate = (7 / 10) * 100', () => {
    expect(byId(5).value).toBeCloseTo(70, 4);
  });

  // B. Cost & Budget (6-10)
  it('KPI 6: Budget Variance = Actual Cost - Planned Cost', () => {
    expect(byId(6).value).toBe(-30000); // 50000 - 80000
  });
  it('KPI 7: Cost Performance Index (CPI) = EV / Actual Cost', () => {
    expect(byId(7).value).toBeCloseTo(2.0, 4); // 100000 / 50000
  });
  it('KPI 8: Cost Variance (CV) = EV - Actual Cost', () => {
    expect(byId(8).value).toBe(50000); // 100000 - 50000
  });
  it('KPI 9: Estimate at Completion (EAC) = BAC / CPI', () => {
    expect(byId(9).value).toBeCloseTo(50000, 4); // 100000 / 2.0
  });
  it('KPI 10: Budget Utilization = (Actual Cost / Total Budget) * 100', () => {
    expect(byId(10).value).toBeCloseTo(50, 4); // 50000 / 100000 * 100
  });

  // C. Team & Productivity (11-15)
  it('KPI 11: Resource Utilization Rate = (Actual Working Hrs / Available Hrs) * 100', () => {
    // Task actualHours = 50 + 50 + 0 + 0 = 100; availableHours = 200 -> 50%
    expect(byId(11).value).toBeCloseTo(50, 4);
  });
  it('KPI 12: Employee Productivity = Work Completed / Time Taken', () => {
    // Completed tasks estHours = 40 + 60 = 100; actualHours = 100 -> 1.0
    expect(byId(12).value).toBeCloseTo(1.0, 4);
  });
  it('KPI 13: Team Velocity = Total Story Points Completed', () => {
    expect(byId(13).value).toBe(55);
  });
  it('KPI 14: Overtime Rate = (Overtime / Total Working Hrs) * 100', () => {
    // totalWorkingHours = 100 + 20 = 120; overtime = 20 -> 16.6667%
    expect(byId(14).value).toBeCloseTo((20 / 120) * 100, 4);
  });
  it('KPI 15: Employee Turnover Rate = (Left / Avg Employees) * 100', () => {
    expect(byId(15).value).toBeCloseTo(20, 4); // 2 / 10 * 100
  });

  // D. Quality (16-20)
  it('KPI 16: Defect Density = Total Defects / Software Size', () => {
    expect(byId(16).value).toBeCloseTo(1.5, 4); // 15 / 10
  });
  it('KPI 17: Defect Resolution Time = Resolution Hrs / Defects Fixed', () => {
    expect(byId(17).value).toBeCloseTo(4.5, 4); // 45 / 10
  });
  it('KPI 18: First Pass Yield = (Passed First Time / Tested) * 100', () => {
    expect(byId(18).value).toBeCloseTo(80, 4); // 40 / 50 * 100
  });
  it('KPI 19: Rework Percentage = (Rework Hrs / Total Working Hrs) * 100', () => {
    expect(byId(19).value).toBeCloseTo((12 / 120) * 100, 4); // 10%
  });
  it('KPI 20: Test Pass Rate = (Passed / Executed) * 100', () => {
    expect(byId(20).value).toBeCloseTo(95, 4); // 190 / 200 * 100
  });

  // E. Customer & Business (21-25)
  it('KPI 21: CSAT = (Satisfied / Total Responses) * 100', () => {
    expect(byId(21).value).toBeCloseTo(85, 4); // 34 / 40 * 100
  });
  it('KPI 22: NPS = Promoters % - Detractors %', () => {
    expect(byId(22).value).toBeCloseTo(55, 4); // 70 - 15
  });
  it('KPI 23: Requirements Completion Rate = (30 / 40) * 100', () => {
    expect(byId(23).value).toBeCloseTo(75, 4);
  });
  it('KPI 24: Project ROI = ((Benefits - Cost) / Cost) * 100', () => {
    expect(byId(24).value).toBeCloseTo(150, 4); // (125000 - 50000) / 50000 * 100
  });
  it('KPI 25: Project Delivery Success Rate = (Successful / Completed) * 100', () => {
    expect(byId(25).value).toBeCloseTo(100, 4); // 1 / 1 * 100
  });

  it('safely returns null (N/A) for zero denominators and empty inputs without NaN/Infinity', () => {
    const emptyKPIs = computeAllKPIs([], [], DEFAULT_KPI_CONFIGS);
    expect(emptyKPIs).toHaveLength(25);
    emptyKPIs.forEach((k) => {
      expect(k.value).toBeNull();
      expect(k.formattedValue).toBe('N/A');
      expect(k.status).toBe('No Data');
    });

    const zeroProject: Project = {
      ...SAMPLE_PROJECT,
      budget: 0,
      actualCost: 0,
      plannedValue: 0,
      milestonesTotal: 0,
      availableHours: 0,
      employeesAvg: 0,
      softwareSizeKloc: 0,
      defectsFixed: 0,
      itemsTested: 0,
      testCasesExecuted: 0,
      csatResponses: 0,
      requirementsTotal: 0,
      status: 'In Progress',
    };
    const zeroKPIs = computeAllKPIs([zeroProject], [], DEFAULT_KPI_CONFIGS);
    zeroKPIs.forEach((k) => {
      if (k.value !== null) {
        expect(Number.isFinite(k.value)).toBe(true);
      }
    });
    expect(zeroKPIs.find((k) => k.id === 4)!.value).toBeNull(); // SPI = EV / 0 -> null
    expect(zeroKPIs.find((k) => k.id === 7)!.value).toBeNull(); // CPI = EV / 0 -> null
    expect(zeroKPIs.find((k) => k.id === 9)!.value).toBeNull(); // EAC = BAC / null -> null
  });

  it('organizes all 25 unique KPIs into 5 categories with 5 sub-KPIs each', () => {
    const categories = new Map<string, number[]>();
    for (const k of kpis) {
      const list = categories.get(k.category) ?? [];
      list.push(k.id);
      categories.set(k.category, list);
    }
    expect(kpis).toHaveLength(25);
    expect(new Set(kpis.map((k) => k.id)).size).toBe(25);
    expect(categories.size).toBe(5);
    for (const [, ids] of categories) {
      expect(ids).toHaveLength(5);
    }
  });

  it('computes Team Lead, Employee, and deduplicated HR Workforce Distribution accurately', () => {
    const activeProj: Project = {
      ...SAMPLE_PROJECT,
      status: 'In Progress',
      teamLeader: 'Lead1',
    };
    const tlPerf = computeTeamLeadPerformance([activeProj], SAMPLE_TASKS);
    expect(tlPerf).toHaveLength(1);
    expect(tlPerf[0].name).toBe('Lead1');
    expect(tlPerf[0].totalTasks).toBe(4);
    expect(tlPerf[0].completedTasks).toBe(2);
    expect(tlPerf[0].completionPct).toBeCloseTo(50, 2);

    const empPerf = computeEmployeePerformance([activeProj], SAMPLE_TASKS);
    expect(empPerf.some((e) => e.name === 'Dev1')).toBe(true);

    // Dev1 appears in multiple tasks on the same active project -> counted only once
    const wf = computeWorkforceDistribution([activeProj], SAMPLE_TASKS, ['Bench User']);
    expect(wf.totalEmployees).toBe(2);
    expect(wf.employeesOnProjects).toBe(1);
    expect(wf.employeesOnBench).toBe(1);
    expect(wf.onProjectsPct).toBeCloseTo(50, 2);
    expect(wf.benchPct).toBeCloseTo(50, 2);
    expect(wf.workingList).toHaveLength(1);
    expect(wf.workingList[0].name).toBe('Dev1');
    expect(wf.workingList[0].assignedProjects).toEqual(['P1 – Test Project']);
    expect(wf.workingList[0].teamLead).toBe('Lead1');
    expect(wf.benchList).toHaveLength(1);
    expect(wf.benchList[0].name).toBe('Bench User');
    expect(wf.benchList[0].availabilityStatus).toBe('Available');

    const emptyWf = computeWorkforceDistribution([], [], []);
    expect(emptyWf.totalEmployees).toBe(0);
    expect(emptyWf.workingList).toEqual([]);
    expect(emptyWf.benchList).toEqual([]);
  });
});
