import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { OverviewSummary, Project, Task } from '../types/kpi';
import { getProjectCompletionPct } from './kpiEngine';

export interface ReportPayload {
  title: string;
  subtitle: string;
  reportingDate: string;
  periodLabel: string;
  projects: Project[];
  tasks: Task[];
  overview: OverviewSummary;
  chartImageDataUrl?: string | null;
}

function sanitizeSpreadsheetCell(val: string | number): string | number {
  if (typeof val === 'number') return val;
  const str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function exportToCSV(payload: ReportPayload) {
  const headers = [
    'Project Code',
    'Project Name',
    'Project Manager',
    'Status',
    'Priority',
    'Start Date',
    'End Date',
    'Progress %',
    'Total Budget (₹)',
    'Actual Spending (₹)',
    'Remaining Budget (₹)',
    'Reporting Period',
    'Reporting Date',
  ];

  const escapeCsv = (val: string | number) => {
    const safe = sanitizeSpreadsheetCell(val);
    const str = String(safe ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = payload.projects.map((p) => {
    const progress = getProjectCompletionPct(p.id, payload.tasks);
    const remaining = p.budget - p.actualCost;
    return [
      p.code,
      p.name,
      p.manager,
      p.status,
      p.priority,
      p.startDate,
      p.endDate,
      `${progress.toFixed(1)}%`,
      p.budget,
      p.actualCost,
      remaining,
      payload.periodLabel,
      payload.reportingDate,
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${slugify(payload.title)}_${payload.reportingDate}.csv`);
}

export async function exportToExcel(payload: ReportPayload) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProjectKPI';
  wb.created = new Date();

  // Sheet 1: Project Report
  const wsProjects = wb.addWorksheet('Project Report');
  wsProjects.columns = [
    { header: 'Code', key: 'code', width: 10 },
    { header: 'Project Name', key: 'name', width: 28 },
    { header: 'Project Manager', key: 'manager', width: 20 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Start Date', key: 'startDate', width: 14 },
    { header: 'End Date', key: 'endDate', width: 14 },
    { header: 'Progress %', key: 'progress', width: 12 },
    { header: 'Total Budget (₹)', key: 'budget', width: 18 },
    { header: 'Actual Spending (₹)', key: 'actualCost', width: 18 },
    { header: 'Remaining Budget (₹)', key: 'remaining', width: 20 },
    { header: 'Budget Utilization %', key: 'utilization', width: 20 },
    { header: 'Reporting Period', key: 'period', width: 16 },
    { header: 'Reporting Date', key: 'date', width: 16 },
  ];
  wsProjects.getRow(1).font = { bold: true };

  payload.projects.forEach((p) => {
    const progress = getProjectCompletionPct(p.id, payload.tasks);
    const utilization = p.budget > 0 ? (p.actualCost / p.budget) * 100 : 0;
    wsProjects.addRow({
      code: sanitizeSpreadsheetCell(p.code),
      name: sanitizeSpreadsheetCell(p.name),
      manager: sanitizeSpreadsheetCell(p.manager),
      status: p.status,
      priority: p.priority,
      startDate: p.startDate,
      endDate: p.endDate,
      progress: `${progress.toFixed(1)}%`,
      budget: p.budget,
      actualCost: p.actualCost,
      remaining: p.budget - p.actualCost,
      utilization: `${utilization.toFixed(1)}%`,
      period: payload.periodLabel,
      date: payload.reportingDate,
    });
  });

  // Sheet 2: Portfolio Summary
  const wsSummary = wb.addWorksheet('Portfolio Summary');
  wsSummary.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 24 },
  ];
  wsSummary.getRow(1).font = { bold: true };

  const summaryRows = [
    { metric: 'Report Title', value: payload.title },
    { metric: 'Reporting Period', value: payload.periodLabel },
    { metric: 'Reporting Date', value: payload.reportingDate },
    { metric: 'Total Projects', value: payload.overview.totalProjects },
    { metric: 'Active Projects', value: payload.overview.activeProjects },
    { metric: 'Completed Projects', value: payload.overview.completedProjects },
    { metric: 'Delayed Projects', value: payload.overview.delayedProjects },
    { metric: 'Overall Project Progress', value: `${payload.overview.overallCompletionPct.toFixed(1)}%` },
    { metric: 'Total Project Budget (₹)', value: payload.overview.totalBudget },
    { metric: 'Actual Project Spending (₹)', value: payload.overview.actualSpent },
  ];
  summaryRows.forEach((r) => wsSummary.addRow(r));

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `${slugify(payload.title)}_${payload.reportingDate}.xlsx`);
}

export function exportToPDF(payload: ReportPayload) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, 842, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(payload.title, 36, 32);
  doc.setFontSize(10);
  doc.text(
    `${payload.subtitle}  |  Period: ${payload.periodLabel}  |  Generated: ${payload.reportingDate}`,
    36,
    52
  );

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  const summaryText = `Projects: ${payload.overview.totalProjects} (Active: ${payload.overview.activeProjects}, Completed: ${payload.overview.completedProjects}, Delayed: ${payload.overview.delayedProjects})   |   Progress: ${payload.overview.overallCompletionPct.toFixed(1)}%   |   Budget: Rs.${payload.overview.totalBudget.toLocaleString('en-IN')}   |   Spending: Rs.${payload.overview.actualSpent.toLocaleString('en-IN')}`;
  doc.text(summaryText, 36, 90);

  let startY = 108;

  if (payload.chartImageDataUrl) {
    try {
      doc.addImage(payload.chartImageDataUrl, 'PNG', 36, startY, 380, 150);
      startY += 166;
    } catch {
      // ignore if canvas unavailable
    }
  }

  autoTable(doc, {
    startY,
    head: [
      [
        'Code',
        'Project Name',
        'Manager',
        'Status',
        'Priority',
        'Timeline',
        'Progress',
        'Budget',
        'Actual Spending',
      ],
    ],
    body: payload.projects.map((p) => [
      p.code,
      p.name,
      p.manager,
      p.status,
      p.priority,
      `${p.startDate} to ${p.endDate}`,
      `${getProjectCompletionPct(p.id, payload.tasks).toFixed(1)}%`,
      `Rs.${p.budget.toLocaleString('en-IN')}`,
      `Rs.${p.actualCost.toLocaleString('en-IN')}`,
    ]),
    styles: { fontSize: 8, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3) {
        const val = String(data.cell.raw);
        if (val === 'Completed') data.cell.styles.textColor = [5, 150, 105];
        else if (val === 'On Hold') data.cell.styles.textColor = [217, 119, 6];
        else if (val === 'Delayed') data.cell.styles.textColor = [220, 38, 38];
      }
    },
  });

  doc.save(`${slugify(payload.title)}_${payload.reportingDate}.pdf`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}
