import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Edit3, Save, X } from 'lucide-react';
import { FilterBar } from '../components/FilterBar';
import { KPIStatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { KPICategoryId, KPIComputed, ReportingPeriod } from '../types/kpi';
import { CATEGORY_META } from '../utils/kpiEngine';

export const KPICategoryPage: React.FC<{ forcedCategoryId?: KPICategoryId }> = ({
  forcedCategoryId,
}) => {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { allKPIs, filters, updateKPIConfig } = useDashboard();
  const canConfigureKpi = user?.role === 'Team Lead';

  const resolvedId = forcedCategoryId ?? categoryId;
  const validCategory: KPICategoryId =
    (resolvedId as KPICategoryId) in CATEGORY_META
      ? (resolvedId as KPICategoryId)
      : 'time-schedule';

  const meta = CATEGORY_META[validCategory];
  const categoryKPIs = allKPIs.filter((k) => {
    if (k.category !== validCategory) return false;
    if (filters.kpiStatus !== 'all' && k.status !== filters.kpiStatus) return false;
    return true;
  });

  const [editingKpi, setEditingKpi] = useState<KPIComputed | null>(null);
  const [targetVal, setTargetVal] = useState('');
  const [periodVal, setPeriodVal] = useState<ReportingPeriod>('Monthly');

  const openTargetEditor = (kpi: KPIComputed) => {
    setEditingKpi(kpi);
    setTargetVal(String(kpi.target));
    setPeriodVal(kpi.reportingPeriod);
  };

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKpi) return;
    const parsed = Number(targetVal);
    if (Number.isFinite(parsed)) {
      updateKPIConfig(editingKpi.id, parsed, periodVal);
    }
    setEditingKpi(null);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Link to="/kpi-categories" className="hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> KPI Categories
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-medium text-slate-900 dark:text-white">{meta.label}</span>
      </nav>

      {/* Header */}
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{meta.label}</h1>
            <p className="page-subtitle">{meta.description}</p>
          </div>
          <span className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 tabular-nums">
            {categoryKPIs.length} of 5 Sub-KPIs
          </span>
        </div>
      </div>

      <FilterBar showCategoryFilter={false} />

      {/* Sub-KPIs Structured Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">KPI Name</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Formula</th>
                <th className="py-2.5 px-4 text-right">Actual Value</th>
                <th className="py-2.5 px-4 text-right">Target</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {categoryKPIs.map((kpi) => (
                <tr
                  key={kpi.id}
                  onClick={() => navigate(`/kpi/${kpi.id}`)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <Link
                      to={`/kpi/${kpi.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {kpi.name}
                    </Link>
                    <div className="text-[11px] text-slate-400 mt-0.5">{kpi.reportingPeriod}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                    {kpi.description}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-500 dark:text-slate-400 max-w-xs">
                    {kpi.formula}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {kpi.value === null ? (
                      <span className="font-normal text-slate-400 dark:text-slate-500">
                        No Data Available
                      </span>
                    ) : (
                      kpi.formattedValue
                    )}
                  </td>
                  <td
                    className="py-3 px-4 text-right tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span>{kpi.formattedTarget}</span>
                      {canConfigureKpi && (
                        <button
                          type="button"
                          onClick={() => openTargetEditor(kpi)}
                          className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit Target & Period"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <KPIStatusBadge status={kpi.status} />
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {kpi.lastUpdated}
                  </td>
                </tr>
              ))}
              {categoryKPIs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No KPIs match the selected status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Target Modal */}
      {editingKpi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title">Edit Target — {editingKpi.shortName}</h3>
              <button onClick={() => setEditingKpi(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTarget} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Target Value</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={targetVal}
                  onChange={(e) => setTargetVal(e.target.value)}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Reporting Period</label>
                <select
                  value={periodVal}
                  onChange={(e) => setPeriodVal(e.target.value as ReportingPeriod)}
                  className="input-field w-full"
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Yearly">Yearly</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingKpi(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
