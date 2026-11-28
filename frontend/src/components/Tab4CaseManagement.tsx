import React, { useState, useEffect } from 'react';
import { CaseSummaryItem, CaseDetail } from '../types';
import {
  fetchCaseDashboard,
  fetchCaseDetails,
  recordCaseDecision,
  fetchCaseTextReport,
  getCasePdfUrl
} from '../api/client';
import {
  FolderArchive,
  Download,
  FileText,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Calendar,
  Layers,
  ArrowRight,
  ChevronRight
} from 'lucide-react';

interface Tab4CaseManagementProps {
  initialCaseId?: string | null;
}

export const Tab4CaseManagement: React.FC<Tab4CaseManagementProps> = ({
  initialCaseId,
}) => {
  const [cases, setCases] = useState<CaseSummaryItem[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(initialCaseId || null);
  const [selectedCase, setSelectedCase] = useState<CaseDetail | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterDecision, setFilterDecision] = useState<string>('ALL');
  const [filterRisk, setFilterRisk] = useState<string>('ALL');

  // Decision update state
  const [updatingDecision, setUpdatingDecision] = useState<boolean>(false);
  const [decisionSuccess, setDecisionSuccess] = useState<string | null>(null);

  // Text Report Viewer Modal / Drawer
  const [showTextReport, setShowTextReport] = useState<boolean>(false);
  const [textReportContent, setTextReportContent] = useState<string>('');
  const [reportLoading, setReportLoading] = useState<boolean>(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (initialCaseId) {
      setSelectedCaseId(initialCaseId);
      loadCaseDetails(initialCaseId);
    }
  }, [initialCaseId]);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCaseDashboard();
      setCases(list);
      // Auto-select first case if none selected
      if (!selectedCaseId && list.length > 0) {
        setSelectedCaseId(list[0].case_id);
        loadCaseDetails(list[0].case_id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load case dashboard');
    } finally {
      setLoading(false);
    }
  };

  const loadCaseDetails = async (caseId: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const details = await fetchCaseDetails(caseId);
      setSelectedCase(details);
    } catch (err: any) {
      setError(err.message || 'Failed to load case details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setDecisionSuccess(null);
    loadCaseDetails(caseId);
  };

  // Record Decision handler
  const handleDecision = async (decision: 'Suspicious' | 'Legitimate' | 'Inconclusive') => {
    if (!selectedCaseId) return;
    setUpdatingDecision(true);
    setDecisionSuccess(null);
    try {
      await recordCaseDecision(selectedCaseId, decision);
      setDecisionSuccess(`Decision '${decision}' recorded persistently.`);
      // Refresh details and dashboard
      await loadCaseDetails(selectedCaseId);
      await loadDashboard();
    } catch (err: any) {
      setError(err.message || 'Failed to update case decision');
    } finally {
      setUpdatingDecision(false);
    }
  };

  // View Text Report
  const handleViewTextReport = async () => {
    if (!selectedCaseId) return;
    setReportLoading(true);
    try {
      const res = await fetchCaseTextReport(selectedCaseId);
      setTextReportContent(res.report_text);
      setShowTextReport(true);
    } catch (err: any) {
      setError(err.message || 'Failed to generate text report');
    } finally {
      setReportLoading(false);
    }
  };

  // Filter cases
  const filteredCases = cases.filter((c) => {
    const matchesSearch =
      c.case_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.triggering_sender.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.triggering_destination.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDecision =
      filterDecision === 'ALL' || c.decision.toUpperCase() === filterDecision.toUpperCase();

    const matchesRisk =
      filterRisk === 'ALL' || c.risk_level.toUpperCase() === filterRisk.toUpperCase();

    return matchesSearch && matchesDecision && matchesRisk;
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* SECTION HEADER */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Archival & Case Adjudication</span>
          <h2 className="text-base font-bold text-slate-900">
            Case Management & Formal Report Generation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review completed investigations, record final compliance decisions, and download institutional PDF reports.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Cases</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* MAIN TWO-COLUMN WORKSPACE: LEFT LIST (4 COLS) + RIGHT CASE DOSSIER (8 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CASE DASHBOARD TABLE & SEARCH (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">Registered Cases ({cases.length})</h3>
            <span className="text-[11px] font-mono text-slate-500">cases/finguard_cases.json</span>
          </div>

          {/* Search & Filter Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by Case ID or Account..."
                className="w-full text-xs rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <select
                value={filterDecision}
                onChange={(e) => setFilterDecision(e.target.value)}
                className="flex-1 text-[11px] rounded-lg border border-slate-200 p-1.5 bg-white text-slate-700 font-medium"
              >
                <option value="ALL">All Decisions</option>
                <option value="SUSPICIOUS">Suspicious</option>
                <option value="LEGITIMATE">Legitimate</option>
                <option value="INCONCLUSIVE">Inconclusive</option>
                <option value="PENDING">Pending</option>
              </select>

              <select
                value={filterRisk}
                onChange={(e) => setFilterRisk(e.target.value)}
                className="flex-1 text-[11px] rounded-lg border border-slate-200 p-1.5 bg-white text-slate-700 font-medium"
              >
                <option value="ALL">All Risk Levels</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>

          {/* Case List */}
          <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {filteredCases.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No cases match the selected search or filter criteria.
              </div>
            ) : (
              filteredCases.map((c) => {
                const isSelected = selectedCaseId === c.case_id;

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
                  <div
                    key={c.case_id}
                    onClick={() => handleSelectCase(c.case_id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/40 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-xs text-blue-700">{c.case_id}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${riskBadge}`}>
                        {c.risk_level} ({c.risk_score})
                      </span>
                    </div>

                    <div className="text-xs font-mono font-semibold text-slate-800 truncate">
                      {c.triggering_sender} → {c.triggering_destination}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
                      <span className="font-mono font-semibold text-slate-900">
                        ${c.triggering_amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${decBadge}`}>
                        {c.decision}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: DETAILED CASE DOSSIER & ACTIONS (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-6">
          {detailLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-xs text-slate-500">
              <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mb-2" />
              <span>Loading case details from storage...</span>
            </div>
          ) : !selectedCase ? (
            <div className="py-20 text-center text-xs text-slate-400">
              Select a case from the dashboard list to review full evidence.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Dossier Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-slate-900 font-mono">{selectedCase.case_id}</span>
                    <span className="text-xs text-slate-400">
                      // Created: {selectedCase.created_at ? selectedCase.created_at.replace('T', ' ').slice(0, 19) : 'N/A'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Triggering Transfer: <strong className="font-mono text-slate-800">{selectedCase.summary.triggering_sender} → {selectedCase.summary.triggering_destination}</strong>
                  </p>
                </div>

                {/* Report Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleViewTextReport}
                    disabled={reportLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>View Text</span>
                  </button>

                  <a
                    href={getCasePdfUrl(selectedCase.case_id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Audit PDF</span>
                  </a>
                </div>
              </div>

              {/* DECISION RECORDING ACTION BAR (SECTION D) */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Investigator Final Determination
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Status: <strong className="text-slate-900">{selectedCase.decision || 'Pending Review'}</strong>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Select official compliance determination to record persistently into the case record:
                </p>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    onClick={() => handleDecision('Suspicious')}
                    disabled={updatingDecision}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      selectedCase.decision === 'Suspicious'
                        ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-400'
                        : 'bg-white border border-red-300 text-red-700 hover:bg-red-50'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Suspicious</span>
                  </button>

                  <button
                    onClick={() => handleDecision('Legitimate')}
                    disabled={updatingDecision}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      selectedCase.decision === 'Legitimate'
                        ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-400'
                        : 'bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Legitimate</span>
                  </button>

                  <button
                    onClick={() => handleDecision('Inconclusive')}
                    disabled={updatingDecision}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      selectedCase.decision === 'Inconclusive'
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-400'
                        : 'bg-white border border-amber-300 text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Inconclusive</span>
                  </button>
                </div>

                {decisionSuccess && (
                  <p className="text-[11px] text-emerald-700 font-semibold pt-1">
                    ✓ {decisionSuccess}
                  </p>
                )}
              </div>

              {/* CASE DETAILS OVERVIEW TABLE (SECTION C) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Amount</span>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    ${selectedCase.summary.triggering_amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-slate-500">{selectedCase.summary.triggering_type}</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Unified Risk</span>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {selectedCase.summary.risk_score} / 100
                  </div>
                  <span className="text-[10px] font-bold text-blue-600">{selectedCase.summary.risk_level}</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Connected Nodes</span>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {selectedCase.connected_accounts ? selectedCase.connected_accounts.length : 0} Accounts
                  </div>
                  <span className="text-[10px] text-slate-500">Counterparties</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Sequences</span>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {selectedCase.suspicious_sequences ? selectedCase.suspicious_sequences.length : 0} Patterns
                  </div>
                  <span className="text-[10px] text-slate-500">Flagged</span>
                </div>
              </div>

              {/* TIMELINE SUMMARY */}
              {selectedCase.timeline && selectedCase.timeline.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Archived Investigation Timeline ({selectedCase.timeline.length} events)
                  </h4>
                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase sticky top-0">
                        <tr>
                          <th className="py-1.5 px-2">Step</th>
                          <th className="py-1.5 px-2">Transfer</th>
                          <th className="py-1.5 px-2">Role</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedCase.timeline.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-1.5 px-2 font-semibold text-blue-600">{item.step}</td>
                            <td className="py-1.5 px-2 font-semibold text-slate-800">{item.nameorig} → {item.namedest}</td>
                            <td className="py-1.5 px-2 text-slate-500">{item.event}</td>
                            <td className="py-1.5 px-2 text-right font-semibold text-slate-900">
                              ${item.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* TEXT REPORT VIEWER MODAL */}
      {showTextReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  Plain-Text Investigation Report // {selectedCaseId}
                </h3>
              </div>
              <button
                onClick={() => setShowTextReport(false)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold px-2 py-1 rounded"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
              <pre className="font-mono text-xs text-slate-800 whitespace-pre-wrap bg-slate-50 p-4 rounded-xl border border-slate-200 leading-relaxed">
                {textReportContent}
              </pre>
            </div>

            <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-mono">Generated from Tab_4_case_management.generate_report()</span>
              <a
                href={selectedCaseId ? getCasePdfUrl(selectedCaseId) : '#'}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
              >
                Download PDF Version
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
