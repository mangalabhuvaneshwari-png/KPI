import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import type { KPICategoryId, KPIStatus } from '../types/kpi';
import { CATEGORY_META } from '../utils/kpiEngine';

interface FilterBarProps {
  showCategoryFilter?: boolean;
  showStatusFilter?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  showCategoryFilter = true,
  showStatusFilter = true,
}) => {
  const { projects, managers, filters, setFilters, resetFilters } = useDashboard();

  const hasActiveFilter =
    filters.search !== '' ||
    filters.projectId !== 'all' ||
    filters.manager !== 'all' ||
    filters.category !== 'all' ||
    filters.kpiStatus !== 'all';

  return (
    <div className="card-surface p-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
          <Filter className="w-3.5 h-3.5" />
          Filters
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Search projects, managers, codes..."
            className="input-field w-full pl-9"
          />
        </div>

        {/* Project Filter */}
        <select
          aria-label="Filter by project"
          value={filters.projectId}
          onChange={(e) => setFilters((f) => ({ ...f, projectId: e.target.value }))}
          className="input-field"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.name}
            </option>
          ))}
        </select>

        {/* Manager Filter */}
        <select
          aria-label="Filter by project manager"
          value={filters.manager}
          onChange={(e) => setFilters((f) => ({ ...f, manager: e.target.value }))}
          className="input-field"
        >
          <option value="all">All Managers</option>
          {managers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {/* Category Filter */}
        {showCategoryFilter && (
          <select
            aria-label="Filter by KPI category"
            value={filters.category}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                category: e.target.value as KPICategoryId | 'all',
              }))
            }
            className="input-field"
          >
            <option value="all">All Categories</option>
            {Object.values(CATEGORY_META).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}

        {/* KPI Status Filter */}
        {showStatusFilter && (
          <select
            aria-label="Filter by KPI status"
            value={filters.kpiStatus}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                kpiStatus: e.target.value as KPIStatus | 'all',
              }))
            }
            className="input-field"
          >
            <option value="all">All KPI Statuses</option>
            <option value="On Track">On Track</option>
            <option value="At Risk">At Risk</option>
            <option value="Critical">Critical</option>
            <option value="No Data">No Data</option>
          </select>
        )}

        {hasActiveFilter && (
          <button
            onClick={resetFilters}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
};
