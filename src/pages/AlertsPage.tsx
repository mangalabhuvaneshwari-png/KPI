import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Bell, Check, Sliders } from 'lucide-react';
import { AlertSeverityBadge } from '../components/StatusBadge';
import { useDashboard } from '../context/DashboardContext';
import type { AlertSeverity, AlertThresholds } from '../types/kpi';

export const AlertsPage: React.FC = () => {
  const { alerts, alertThresholds, updateAlertThresholds } = useDashboard();
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'all'>('all');
  const [thresholdsForm, setThresholdsForm] = useState<AlertThresholds>(alertThresholds);
  const [saved, setSaved] = useState(false);

  const filteredAlerts =
    severityFilter === 'all'
      ? alerts
      : alerts.filter((a) => a.severity === severityFilter);

  const counts = {
    Critical: alerts.filter((a) => a.severity === 'Critical').length,
    Warning: alerts.filter((a) => a.severity === 'Warning').length,
    Information: alerts.filter((a) => a.severity === 'Information').length,
    Success: alerts.filter((a) => a.severity === 'Success').length,
  };

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    updateAlertThresholds(thresholdsForm);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Alerts & Risk Notifications
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
          Automatic real-time monitoring for schedule delays, approaching deadlines, budget overruns, quality drops, and CSAT risks.
        </p>
      </div>

      {/* Severity Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSeverityFilter('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            severityFilter === 'all'
              ? 'bg-brand-600 text-white border-brand-600'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          All ({alerts.length})
        </button>
        {(['Critical', 'Warning', 'Information', 'Success'] as AlertSeverity[]).map((sev) => (
          <button
            key={sev}
            onClick={() => setSeverityFilter(sev)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              severityFilter === sev
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {sev} ({counts[sev]})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts Feed */}
        <div className="lg:col-span-2 space-y-3">
          {filteredAlerts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
              <Bell className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                No alerts match the selected severity filter.
              </p>
            </div>
          ) : (
            filteredAlerts.map((alert) => (
              <div
                key={alert.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-start gap-3.5"
              >
                <div className="mt-0.5">
                  <AlertCircle
                    className={`w-5 h-5 ${
                      alert.severity === 'Critical'
                        ? 'text-rose-500'
                        : alert.severity === 'Warning'
                        ? 'text-amber-500'
                        : alert.severity === 'Success'
                        ? 'text-emerald-500'
                        : 'text-sky-500'
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {alert.title}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">{alert.category}</span>
                      <AlertSeverityBadge severity={alert.severity} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {alert.message}
                  </p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
                    <span>Detected: {alert.timestamp}</span>
                    {alert.kpiId && (
                      <Link
                        to={`/kpi/${alert.kpiId}`}
                        className="text-brand-600 dark:text-brand-400 font-medium hover:underline"
                      >
                        Inspect KPI #{alert.kpiId} →
                      </Link>
                    )}
                    {alert.projectId && (
                      <Link
                        to="/projects"
                        className="text-brand-600 dark:text-brand-400 font-medium hover:underline"
                      >
                        View Projects →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Threshold Configuration */}
        <div className="card-surface p-5 h-fit">
          <div className="flex items-center gap-2 mb-1">
            <Sliders className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Alert Threshold Rules
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Configure when automatic notifications are triggered.
          </p>
          <form onSubmit={handleSaveThresholds} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">
                Deadline Warning Window (Days)
              </label>
              <input
                type="number"
                min={1}
                value={thresholdsForm.deadlineWarningDays}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    deadlineWarningDays: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Budget Utilization Limit (%)
              </label>
              <input
                type="number"
                min={1}
                value={thresholdsForm.budgetUtilizationLimitPct}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    budgetUtilizationLimitPct: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Minimum Schedule Performance Index (SPI)
              </label>
              <input
                type="number"
                step="0.05"
                min={0.1}
                value={thresholdsForm.scheduleBehindSpi}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    scheduleBehindSpi: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Minimum Test Pass Rate (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={thresholdsForm.testPassRateMinPct}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    testPassRateMinPct: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Max Defect Density (defects/KLOC)
              </label>
              <input
                type="number"
                step="0.1"
                min={0.1}
                value={thresholdsForm.defectDensityMax}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    defectDensityMax: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Minimum CSAT (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={thresholdsForm.csatMinPct}
                onChange={(e) =>
                  setThresholdsForm({
                    ...thresholdsForm,
                    csatMinPct: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {saved ? <Check className="w-4 h-4" /> : null}
              {saved ? 'Thresholds Updated' : 'Apply Thresholds'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
