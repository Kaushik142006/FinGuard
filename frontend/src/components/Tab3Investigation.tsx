import React, { useState, useEffect } from 'react';
import {
  TransactionPayload,
  AssessmentResponse,
  InvestigationResult
} from '../types';
import { runInvestigation, createCase } from '../api/client';
import {
  FileSearch,
  ShieldAlert,
  ArrowRight,
  FolderPlus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Activity,
  GitCommit,
  RefreshCw,
  FolderArchive,
  Info
} from 'lucide-react';

interface Tab3InvestigationProps {
  currentTransaction: TransactionPayload;
  currentAssessment: AssessmentResponse | null;
  onCaseCreated: (caseId: string) => void;
  onSelectAccountForNetwork?: (accId: string) => void;
}

export const Tab3Investigation: React.FC<Tab3InvestigationProps> = ({
  currentTransaction,
  currentAssessment,
  onCaseCreated,
  onSelectAccountForNetwork,
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [investigation, setInvestigation] = useState<InvestigationResult | null>(null);
  const [stepWindow, setStepWindow] = useState<number>(2);
  const [creatingCase, setCreatingCase] = useState<boolean>(false);
  const [caseSuccess, setCaseSuccess] = useState<string | null>(null);

  // Run automated deep-dive investigation
  const executeInvestigation = async () => {
    setLoading(true);
    setError(null);
    setCaseSuccess(null);
    try {
      const unifiedObj = currentAssessment ? currentAssessment.unified_result : {
        risk_score: 50.0,
        risk_level: 'MEDIUM',
        prediction: 'UNUSUAL',
      };
      const res = await runInvestigation(currentTransaction, unifiedObj, stepWindow);
      setInvestigation(res);
    } catch (err: any) {
      setError(err.message || 'Automated investigation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    executeInvestigation();
  }, [currentTransaction, currentAssessment, stepWindow]);

  // Create Case action
  const handleCreateCase = async () => {
    if (!investigation) return;
    setCreatingCase(true);
    try {
      const res = await createCase(investigation);
      setCaseSuccess(res.case_id);
      onCaseCreated(res.case_id);
    } catch (err: any) {
      setError(err.message || 'Failed to create case');
    } finally {
      setCreatingCase(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* SECTION HEADER & PRIMARY "CREATE CASE" ACTION */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deep-Dive Evidence Synthesis</span>
          <h2 className="text-base font-bold text-slate-900">
            Investigation Engine // Transaction: {currentTransaction.nameorig} → {currentTransaction.namedest}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Auto-synthesizes historical records from <code className="font-mono">Fraud.csv</code> and assesses behavioural sequence patterns.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Step Window Selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Window:</span>
            <select
              value={stepWindow}
              onChange={(e) => setStepWindow(parseInt(e.target.value) || 2)}
              className="text-xs rounded border border-slate-200 p-1 bg-white font-mono"
            >
              <option value={1}>1 Step</option>
              <option value={2}>2 Steps (Default)</option>
              <option value={5}>5 Steps</option>
            </select>
          </div>

          {/* Create Case Button */}
          <button
            onClick={handleCreateCase}
            disabled={creatingCase || !investigation}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-sm transition-all cursor-pointer"
          >
            {creatingCase ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <FolderPlus className="w-4 h-4 text-emerald-400" />
            )}
            <span>Create Case in Tab 4</span>
          </button>
        </div>
      </div>

      {caseSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <strong>Case Registered: {caseSuccess}</strong>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                All evidence, timeline records, and connected accounts have been saved persistently to cases/finguard_cases.json.
              </p>
            </div>
          </div>
          <button
            onClick={() => onCaseCreated(caseSuccess)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 cursor-pointer"
          >
            Open in Case Management
          </button>
        </div>
      )}

      {loading && !investigation ? (
        <div className="p-16 flex flex-col items-center justify-center min-h-[350px]">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-700">Synthesizing Investigative Context & Sequences...</p>
          <p className="text-xs text-slate-400 mt-1">Cross-referencing sender, receiver, and network transfers</p>
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-center">
          <AlertTriangle className="w-6 h-6 text-red-600 mx-auto mb-2" />
          <p className="font-semibold">{error}</p>
        </div>
      ) : investigation ? (
        <div className="space-y-6">
          {/* 1. TRIGGERING TRANSACTION & RISK SUMMARY */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Triggering Transfer</span>
              <div className="font-mono font-bold text-slate-900 text-sm mt-1 truncate">
                {currentTransaction.nameorig} → {currentTransaction.namedest}
              </div>
              <p className="text-xs font-semibold text-blue-600 mt-0.5">
                ${currentTransaction.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({currentTransaction.type})
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Unified Risk Score</span>
              <div className="font-mono font-bold text-slate-900 text-sm mt-1">
                {currentAssessment?.unified_result.risk_score || 'N/A'} / 100
              </div>
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border mt-0.5 ${
                  currentAssessment?.unified_result.risk_level === 'CRITICAL'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : currentAssessment?.unified_result.risk_level === 'HIGH'
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : currentAssessment?.unified_result.risk_level === 'MEDIUM'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {currentAssessment?.unified_result.risk_level || 'LOW'} RISK
              </span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Connected Accounts</span>
              <div className="font-mono font-bold text-slate-900 text-sm mt-1">
                {investigation.connected_accounts.length} Counterparties
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {investigation.connected_accounts.slice(0, 3).join(', ') || 'No secondary counterparties'}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Suspicious Patterns</span>
              <div className="font-mono font-bold text-slate-900 text-sm mt-1">
                {investigation.suspicious_sequences.length} Sequences Detected
              </div>
              <p className="text-[11px] text-slate-500">
                {investigation.suspicious_sequences.length > 0 ? 'Requires Analyst Review' : 'No rapid forwarding'}
              </p>
            </div>
          </div>

          {/* 2. SUSPICIOUS TRANSACTION SEQUENCES (SECTION C) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Suspicious Transaction Sequence Identification
            </h3>
            <p className="text-[11px] text-slate-500">
              Detects high-velocity smurfing, rapid fund forwarding, fund splitting, and repeated circular movements.
            </p>

            {investigation.suspicious_sequences.length === 0 ? (
              <div className="p-6 rounded-lg bg-slate-50 text-center text-xs text-slate-500 border border-slate-100">
                No suspicious multi-transaction sequences detected within step window {stepWindow}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {investigation.suspicious_sequences.map((seq, i) => (
                  <div key={i} className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900 uppercase">
                        {seq.pattern}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-900">
                        ${(seq.total_amount ?? seq.amount)?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-700">
                      Account: <strong>{seq.account}</strong> ({seq.direction})
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{seq.details ?? seq.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. EVIDENCE CLASSIFICATION (SECTION F) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Three-Tier Evidence Classification
            </h3>
            <p className="text-[11px] text-slate-500">
              Strictly delineates confirmed transaction records from algorithmic patterns and predictive indicators.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Tier 1: Confirmed Facts */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                  <h4 className="text-xs font-bold uppercase text-slate-800">1. Confirmed Facts</h4>
                </div>
                <p className="text-[11px] text-slate-500">
                  Direct transaction log entries with immutable amounts and account IDs.
                </p>
                <div className="pt-2 text-xs font-mono space-y-1 text-slate-700">
                  <div>• Verified Records: {investigation.evidence.length} transactions</div>
                  <div>• Accounts Involved: {investigation.connected_accounts.length + 2}</div>
                  <div>• Triggering Amount: ${currentTransaction.amount.toLocaleString()}</div>
                </div>
              </div>

              {/* Tier 2: Detected Patterns */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <h4 className="text-xs font-bold uppercase text-slate-800">2. Detected Patterns</h4>
                </div>
                <p className="text-[11px] text-slate-500">
                  Algorithmic behavioral patterns identified across time windows.
                </p>
                <div className="pt-2 text-xs font-mono space-y-1 text-slate-700">
                  <div>• Sequences Detected: {investigation.suspicious_sequences.length}</div>
                  <div>• Structuring Flag: {investigation.suspicious_sequences.some(s => s.pattern.includes('Split') || s.pattern.includes('Forward')) ? 'YES' : 'NO'}</div>
                  <div>• Window Duration: {stepWindow} step(s)</div>
                </div>
              </div>

              {/* Tier 3: Risk Indicators */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                  <h4 className="text-xs font-bold uppercase text-slate-800">3. Risk Indicators</h4>
                </div>
                <p className="text-[11px] text-slate-500">
                  Advisory model scores and triggered compliance heuristics.
                </p>
                <div className="pt-2 text-xs font-mono space-y-1 text-slate-700">
                  <div>• Unified Index: {currentAssessment?.unified_result.risk_score || 'N/A'}/100</div>
                  <div>• Random Forest: {currentAssessment?.ml1_result.risk_score || 'N/A'}</div>
                  <div>• Isolation Forest: {currentAssessment?.ml2_result.risk_score || 'N/A'}</div>
                </div>
              </div>
            </div>

            {/* Information Gaps / Checklist */}
            {investigation.evidence_classification?.missing_investigation_information &&
              investigation.evidence_classification.missing_investigation_information.length > 0 && (
                <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">Investigation Information Notes:</span>
                  <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px] text-slate-600 font-mono">
                    {investigation.evidence_classification.missing_investigation_information.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>

          {/* 4. CHRONOLOGICAL INVESTIGATION TIMELINE (SECTION E) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              Chronological Investigation Timeline
            </h3>
            <p className="text-[11px] text-slate-500">
              Chronological sequence of verified financial events in their authentic step order.
            </p>

            {investigation.timeline.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No multi-step timeline events associated with this transaction.
              </div>
            ) : (
              <div className="relative pl-6 border-l-2 border-blue-200 space-y-6 py-2">
                {investigation.timeline.map((event, idx) => (
                  <div key={idx} className="relative group">
                    {/* Circle Bullet */}
                    <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white bg-blue-600 group-hover:scale-125 transition-transform"></div>

                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-blue-700 font-mono text-[11px]">
                          STEP {event.step} // {event.event}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-600">
                          {event.evidence_category}
                        </span>
                      </div>
                      <div className="text-slate-800 font-mono font-medium">
                        {event.nameorig} → {event.namedest}
                      </div>
                      <div className="text-slate-500 font-semibold font-mono">
                        Amount: ${event.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. ASSOCIATED ACCOUNT ACTIVITY TABLE (SECTION B) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Associated Counterparty Transfers</h3>
                <p className="text-[11px] text-slate-500">Transactions involving destination and connected ring accounts</p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {investigation.associated_activity.length} Records
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-2 px-3">Step</th>
                    <th className="py-2 px-3">Sender</th>
                    <th className="py-2 px-3">Destination</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {investigation.associated_activity.slice(0, 8).map((tx, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3">{tx.step}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">{tx.nameorig}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">{tx.namedest}</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        ${tx.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
