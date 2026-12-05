import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { FilterBar } from '../components/FilterBar';
import { useDashboard } from '../context/DashboardContext';
import type { KPICategoryId } from '../types/kpi';
import { CATEGORY_META } from '../utils/kpiEngine';

const CATEGORY_ORDER: KPICategoryId[] = [
  'time-schedule',
  'cost-budget',
  'team-productivity',
  'quality',
  'customer-business',
];

export const KPICategoriesPage: React.FC = () => {
  const { allKPIs } = useDashboard();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">KPI Categories</h1>
        <p className="page-subtitle">
          25 enterprise KPIs organized into 5 core performance categories (5 sub-KPIs each).
        </p>
      </div>

      <FilterBar showCategoryFilter={false} showStatusFilter={false} />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {CATEGORY_ORDER.map((catId) => {
          const meta = CATEGORY_META[catId];
          const kpis = allKPIs.filter((k) => k.category === catId);
          const withData = kpis.filter((k) => k.value !== null);
          const onTrackCount = withData.filter((k) => k.status === 'On Track').length;
          const atRiskOrCritical = withData.filter(
            (k) => k.status === 'At Risk' || k.status === 'Critical'
          ).length;

          return (
            <div
              key={catId}
              className="card-surface p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {meta.label}
                  </h2>
                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    {kpis.length} KPIs
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {meta.description}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  {withData.length > 0 ? (
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>Category Summary</span>
                      <span>
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {onTrackCount} On Track
                        </strong>
                        {atRiskOrCritical > 0 ? ` · ${atRiskOrCritical} Attention` : ''}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500">No Data Available</span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[180px]">
                  {kpis.map((k) => k.shortName).join(' · ')}
                </span>
                <Link
                  to={`/categories/${catId}`}
                  className="btn-secondary shrink-0"
                >
                  View KPIs <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
