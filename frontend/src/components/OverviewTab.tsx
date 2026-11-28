import React, { useEffect, useState } from 'react';
import { OverviewMetrics } from '../types';
import { fetchOverview } from '../api/client';
import { TabId } from './Sidebar';
import {
  TrendingUp,
  AlertTriangle,
  FolderArchive,
  Layers,
  ArrowRight,
  ShieldAlert,
  GitFork,
  FileSearch,
  CheckCircle2,
  Clock,
  RefreshCw,
  CreditCard,
  DollarSign
} from 'lucide-react';

interface OverviewTabProps {
  onNavigateTab: (tab: TabId) => void;
  onOpenCase?: (caseId: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  onNavigateTab,
  onOpenCase,
}) => {
  const [data, setData] = useState<OverviewMetrics | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOverview();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load overview data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !data) {
    return (
      <div className="p-12 flex flex-col items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-4" />
        <p className="text-sm font-semibold text-slate-700">Calculating Live Investigation Statistics...</p>
        <p className="text-xs text-slate-400 mt-1">Aggregating user history records & saved case archives</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <div className="p-6 rounded-xl bg-red-50 border border-red-200 text-red-700 max-w-lg mx-auto text-center">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-2" />
          <h3 className="font-bold text-sm">Failed to Load Overview Data</h3>
          <p className="text-xs mt-1 text-red-600">{error}</p>
          <button
            onClick={loadData}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const { metrics, risk_distribution, decisions_count, recent_cases, transaction_type_breakdown } = data;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Quick Refresh */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">Investigation Platform Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time status calculated directly from active <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[11px]">user_history.xlsx</code> and case storage.
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {/* Primary KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">History Transactions</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            {metrics.total_transactions_processed.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>Total Volume:</span>
            <span className="font-semibold text-slate-800">${metrics.total_transaction_volume.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Flagged Anomalies</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 font-mono">
            {metrics.flagged_anomalies_count.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>&gt;99th Percentile:</span>
            <span className="font-semibold text-slate-800">${data.amount_percentiles.p99.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Average Transaction</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            ${metrics.average_transaction_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>Max Recorded:</span>
            <span className="font-semibold text-slate-800">${metrics.max_transaction_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cases Registered</span>
            <FolderArchive className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 font-mono">
            {metrics.total_cases_created}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>Reviewed & Decided:</span>
            <span className="font-semibold text-slate-800">
              {(decisions_count.Suspicious || 0) + (decisions_count.Legitimate || 0) + (decisions_count.Inconclusive || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Middle Row: Risk Distribution & Decisions Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Distribution Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs lg:col-span-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Case Risk Level Distribution
          </h3>
          <div className="space-y-3">
            {[
              { level: 'CRITICAL', label: 'Critical Risk', count: risk_distribution.CRITICAL || 0, color: 'from-red-500 to-rose-400', text: 'text-red-700', bg: 'bg-red-50' },
              { level: 'HIGH', label: 'High Risk', count: risk_distribution.HIGH || 0, color: 'from-orange-500 to-amber-400', text: 'text-orange-700', bg: 'bg-orange-50' },
              { level: 'MEDIUM', label: 'Medium Risk', count: risk_distribution.MEDIUM || 0, color: 'from-amber-400 to-yellow-300', text: 'text-amber-700', bg: 'bg-amber-50' },
              { level: 'LOW', label: 'Low Risk', count: risk_distribution.LOW || 0, color: 'from-emerald-500 to-teal-400', text: 'text-emerald-700', bg: 'bg-emerald-50' },
            ].map((r) => {
              const total = Math.max(metrics.total_cases_created, 1);
              const pct = ((r.count / total) * 100).toFixed(0);
              return (
                <div key={r.level} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{r.label}</span>
                    <span className="font-mono text-slate-500">{r.count} cases ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden ring-1 ring-inset ring-slate-200/70">
                    <div className={`bg-gradient-to-r ${r.color} h-full rounded-full transition-[width] duration-700 ease-out shadow-sm`} style={{ width: `${r.count > 0 ? Math.max((r.count / total) * 100, 2) : 0}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Investigator Decisions */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Investigator Decisions Recorded
            </h4>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-lg bg-red-50 border border-red-200">
                <span className="text-[10px] font-bold text-red-700 uppercase">Suspicious</span>
                <p className="text-base font-extrabold text-red-800 font-mono mt-0.5">{decisions_count.Suspicious || 0}</p>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-bold text-emerald-700 uppercase">Legitimate</span>
                <p className="text-base font-extrabold text-emerald-800 font-mono mt-0.5">{decisions_count.Legitimate || 0}</p>
              </div>
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-[10px] font-bold text-amber-700 uppercase">Inconclusive</span>
                <p className="text-base font-extrabold text-amber-800 font-mono mt-0.5">{decisions_count.Inconclusive || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Transaction Type Breakdown & Account Universe */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active User Transaction Portfolio Distribution
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {metrics.unique_origin_accounts} Senders / {metrics.unique_destination_accounts} Destinations
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
            {Object.entries(transaction_type_breakdown).map(([type, count]) => {
              const total = metrics.total_transactions_processed || 1;
              const pct = ((count / total) * 100).toFixed(1);
              return (
                <div key={type} className="p-3 rounded-xl bg-gradient-to-br from-white to-slate-50 border border-slate-200 shadow-sm hover:border-blue-200 transition-colors">
                  <span className="text-[10px] font-bold uppercase text-slate-500">{type}</span>
                  <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">{count}</div>
                  <span className="text-[10px] text-slate-400">{pct}% of history</span>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-[width] duration-700" style={{ width: `${Math.max(Number(pct), count > 0 ? 2 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Module Jump Cards */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Fast Navigation to Investigation Modules
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                onClick={() => onNavigateTab('tab1')}
                className="p-3 text-left rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all cursor-pointer group"
              >
                <ShieldAlert className="w-4 h-4 text-blue-600 mb-1" />
                <div className="text-xs font-bold text-slate-800 group-hover:text-blue-700">Tab 1: Monitor</div>
                <div className="text-[10px] text-slate-500">Run Dual-ML Risk Scoring</div>
              </button>

              <button
                onClick={() => onNavigateTab('tab2')}
                className="p-3 text-left rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all cursor-pointer group"
              >
                <GitFork className="w-4 h-4 text-indigo-600 mb-1" />
                <div className="text-xs font-bold text-slate-800 group-hover:text-indigo-700">Tab 2: Network</div>
                <div className="text-[10px] text-slate-500">Circular & Mule Rings</div>
              </button>

              <button
                onClick={() => onNavigateTab('tab3')}
                className="p-3 text-left rounded-lg border border-slate-200 hover:border-cyan-400 hover:bg-cyan-50/50 transition-all cursor-pointer group"
              >
                <FileSearch className="w-4 h-4 text-cyan-600 mb-1" />
                <div className="text-xs font-bold text-slate-800 group-hover:text-cyan-700">Tab 3: Evidence</div>
                <div className="text-[10px] text-slate-500">Timeline & Sequences</div>
              </button>

              <button
                onClick={() => onNavigateTab('tab4')}
                className="p-3 text-left rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 transition-all cursor-pointer group"
              >
                <FolderArchive className="w-4 h-4 text-emerald-600 mb-1" />
                <div className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">Tab 4: Cases</div>
                <div className="text-[10px] text-slate-500">Decision & PDF Export</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Case Management Activity */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Investigation Cases</h3>
            <p className="text-xs text-slate-500">Auditable case records persistently saved on system disk.</p>
          </div>
          <button
            onClick={() => onNavigateTab('tab4')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
          >
            <span>View All Cases</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recent_cases.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No investigation cases recorded yet. Assess a transaction in Tab 1 and create a case in Tab 3.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Case ID</th>
                  <th className="py-2.5 px-3 font-semibold">Created</th>
                  <th className="py-2.5 px-3 font-semibold">Triggering Transfer</th>
                  <th className="py-2.5 px-3 font-semibold">Amount</th>
                  <th className="py-2.5 px-3 font-semibold">Risk Level</th>
                  <th className="py-2.5 px-3 font-semibold">Decision</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent_cases.map((c) => {
                  const riskBadge =
                    c.risk_level === 'CRITICAL'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : c.risk_level === 'HIGH'
                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                      : c.risk_level === 'MEDIUM'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                  const decBadge =
                    c.decision === 'Suspicious'
                      ? 'bg-red-100 text-red-800'
                      : c.decision === 'Legitimate'
                      ? 'bg-emerald-100 text-emerald-800'
                      : c.decision === 'Inconclusive'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600';

                  return (
                    <tr key={c.case_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{c.case_id}</td>
                      <td className="py-3 px-3 text-slate-500">
                        {c.created_at ? c.created_at.replace('T', ' ').slice(0, 19) : 'N/A'}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-800">
                        {c.triggering_sender} → {c.triggering_destination}
                      </td>
                      <td className="py-3 px-3 font-semibold font-mono text-slate-900">
                        ${c.triggering_amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${riskBadge}`}>
                          {c.risk_level} ({c.risk_score})
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${decBadge}`}>
                          {c.decision}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            if (onOpenCase) onOpenCase(c.case_id);
                            onNavigateTab('tab4');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-all cursor-pointer"
                        >
                          Review Case
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
