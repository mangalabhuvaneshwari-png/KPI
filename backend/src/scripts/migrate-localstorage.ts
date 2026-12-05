import { readFileSync } from 'fs';

/**
 * Stage 7: Safe, repeatable localStorage Export Validator & Dry-Run Migration Script.
 * Validates exported JSON from `pulsekpi_state_v1` without deleting localStorage data.
 * Usage:
 *   npx tsx src/scripts/migrate-localstorage.ts path/to/pulsekpi_backup.json
 */
export interface ValidationReport {
  valid: boolean;
  projectCount: number;
  taskCount: number;
  kpiConfigCount: number;
  errors: string[];
}

export function validateLocalStorageExport(raw: unknown): ValidationReport {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, projectCount: 0, taskCount: 0, kpiConfigCount: 0, errors: ['Root payload must be a JSON object'] };
  }

  const data = raw as Record<string, unknown>;
  const projects = Array.isArray(data.projects) ? data.projects : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const kpiConfigs = Array.isArray(data.kpiConfigs) ? data.kpiConfigs : [];

  const projectIds = new Set<string>();
  const projectCodes = new Set<string>();

  projects.forEach((p: any, idx: number) => {
    if (!p?.id || !p?.code || !p?.name) {
      errors.push(`Project at index ${idx} is missing required id, code, or name.`);
      return;
    }
    if (projectIds.has(p.id)) errors.push(`Duplicate project ID detected: ${p.id}`);
    if (projectCodes.has(p.code)) errors.push(`Duplicate project code detected: ${p.code}`);
    if (typeof p.budget !== 'number' || p.budget < 0) {
      errors.push(`Project ${p.code} has invalid negative or non-numeric budget.`);
    }
    projectIds.add(p.id);
    projectCodes.add(p.code);
  });

  const taskIds = new Set<string>();
  tasks.forEach((t: any, idx: number) => {
    if (!t?.id || !t?.name || !t?.projectId) {
      errors.push(`Task at index ${idx} is missing required id, name, or projectId.`);
      return;
    }
    if (taskIds.has(t.id)) errors.push(`Duplicate task ID detected: ${t.id}`);
    if (!projectIds.has(t.projectId)) {
      errors.push(`Task ${t.id} references non-existent projectId: ${t.projectId}`);
    }
    taskIds.add(t.id);
  });

  return {
    valid: errors.length === 0,
    projectCount: projects.length,
    taskCount: tasks.length,
    kpiConfigCount: kpiConfigs.length,
    errors,
  };
}

if (process.argv[2]) {
  const content = JSON.parse(readFileSync(process.argv[2], 'utf-8'));
  const report = validateLocalStorageExport(content);
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) process.exit(1);
}
