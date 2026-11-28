import React, { useState, useEffect } from 'react';
import {
  TransactionPayload,
  AssessmentResponse,
  HistoryAnalytics
} from '../types';
import {
  uploadHistoryFile,
  assessTransaction,
  fetchHistoryAnalytics,
  sendAIDefenderMessage
} from '../api/client';
import {
  Upload,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Bot,
  Send,
  Sparkles,
  BarChart3,
  Layers,
  Search,
  RefreshCw,
  Info
} from 'lucide-react';

interface Tab1MonitoringProps {
  onProceedToInvestigation: (tx: TransactionPayload, assessment: AssessmentResponse) => void;
  initialTransaction?: TransactionPayload;
  initialAssessment?: AssessmentResponse | null;
  activeUser: string;
  onActiveUserChange: (userId: string) => void;
}

type TransactionFormValues = Omit<
  TransactionPayload,
  'step' | 'amount' | 'oldbalanceorg' | 'oldbalancedest'
> & {
  step: string;
  amount: string;
  oldbalanceorg: string;
  oldbalancedest: string;
};

const createTransactionForm = (transaction?: TransactionPayload): TransactionFormValues => {
  if (!transaction || (!transaction.type && !transaction.nameorig && !transaction.namedest)) {
    return {
      step: '1',
      type: '',
      amount: '',
      nameorig: '',
      oldbalanceorg: '',
      namedest: '',
      oldbalancedest: '',
    };
  }

  return {
    step: String(transaction.step ?? 1),
    type: transaction.type,
    amount: String(transaction.amount),
    nameorig: transaction.nameorig,
    oldbalanceorg: String(transaction.oldbalanceorg),
    namedest: transaction.namedest,
    oldbalancedest: String(transaction.oldbalancedest),
  };
};

export const Tab1Monitoring: React.FC<Tab1MonitoringProps> = ({
  onProceedToInvestigation,
  initialTransaction,
  initialAssessment,
  activeUser,
  onActiveUserChange,
}) => {
  // --- A. Upload State ---
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<{
    success?: boolean;
    message?: string;
    records?: number;
    columns?: string[];
  } | null>(null);

  // --- B. Transaction Input State ---
  const [txForm, setTxForm] = useState<TransactionFormValues>(() => createTransactionForm(initialTransaction));
  const [assessing, setAssessing] = useState<boolean>(false);
  const [assessment, setAssessment] = useState<AssessmentResponse | null>(initialAssessment || null);
  const [assessError, setAssessError] = useState<string | null>(null);

  // --- E. History Analytics State ---
  const [analytics, setAnalytics] = useState<HistoryAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const [searchAccount, setSearchAccount] = useState<string>('C1000009');

  // --- F. AI Defender Chat State ---
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'defender'; text: string }>>([
    {
      sender: 'defender',
      text: 'Greetings. I am AI Defender, the financial investigation agent of FinGuard. You can ask me to explain the risk factors, individual model divergence, or request an evidence breakdown for the assessed transaction.',
    },
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [threadId, setThreadId] = useState<string>(() => `thread-${Date.now()}`);

  // Load history analytics on mount
  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async (accId?: string) => {
    setAnalyticsLoading(true);
    try {
      const res = await fetchHistoryAnalytics(accId || searchAccount);
      setAnalytics(res);
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  // Upload handler
  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    if (!activeUser.trim()) {
      setUploadStatus({ success: false, message: 'Enter a profile ID before uploading history.' });
      return;
    }
    setUploading(true);
    setUploadStatus(null);
    try {
      const res = await uploadHistoryFile(uploadFile, activeUser.trim());
      setUploadStatus({
        success: true,
        message: res.message,
        records: res.total_records,
        columns: res.columns,
      });
      onActiveUserChange(res.active_user);
      // Refresh analytics with the newly active file
      await loadAnalytics();
    } catch (err: any) {
      setUploadStatus({
        success: false,
        message: err.message || 'File upload failed. Ensure the CSV or Excel file contains the required columns.',
      });
    } finally {
      setUploading(false);
    }
  };

  // Transaction submission handler
  const handleAssess = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeUser.trim()) {
      setAssessError('Enter an active profile ID before assessing a transaction.');
      return;
    }
    setAssessing(true);
    setAssessError(null);
    try {
      const res = await assessTransaction({
        ...txForm,
        user_id: activeUser.trim(),
        step: Number.parseInt(txForm.step, 10) || 1,
        amount: Number.parseFloat(txForm.amount),
        oldbalanceorg: Number.parseFloat(txForm.oldbalanceorg),
        oldbalancedest: Number.parseFloat(txForm.oldbalancedest),
      });
      setAssessment(res);

      // Reset AI Defender conversation context for the newly evaluated transaction
      setChatMessages([
        {
          sender: 'defender',
          text: `Transaction ${res.transaction.nameorig} → ${res.transaction.namedest} assessed with Unified Risk Score: ${res.unified_result.risk_score}/100 (${res.unified_result.risk_level}). How can I assist with this finding?`,
        },
      ]);
    } catch (err: any) {
      setAssessError(err.message || 'Transaction assessment failed.');
    } finally {
      setAssessing(false);
    }
  };

  // AI Defender chat message handler
  const handleSendMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || chatInput;
    if (!textToSend.trim() || chatLoading) return;

    const userMsg = { sender: 'user' as const, text: textToSend };
    setChatMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setChatInput('');
    setChatLoading(true);

    try {
      const res = await sendAIDefenderMessage({
        thread_id: threadId,
        message: textToSend,
        ml1_result: assessment?.ml1_result,
        ml2_result: assessment?.ml2_result,
        rule_result: assessment?.rule_result,
        unified_result: assessment?.unified_result,
      });
      setChatMessages((prev) => [...prev, { sender: 'defender', text: res.reply }]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        { sender: 'defender', text: `Consultation error: ${err.message || 'Unable to connect to AI Defender.'}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Sample Presets for investigator convenience
  const loadPreset = (preset: 'normal' | 'suspicious' | 'large_cashout') => {
    if (preset === 'normal') {
      setTxForm({
        step: '1',
        type: 'PAYMENT',
        amount: '318.3',
        nameorig: 'C1000016',
        oldbalanceorg: '13126.36',
        namedest: 'M2000039',
        oldbalancedest: '23409.18',
      });
    } else if (preset === 'suspicious') {
      setTxForm({
        step: '1',
        type: 'CASH_IN',
        amount: '3380.97',
        nameorig: 'C1000009',
        oldbalanceorg: '10727.48',
        namedest: 'C9000013',
        oldbalancedest: '751770.37',
      });
    } else if (preset === 'large_cashout') {
      setTxForm({
        step: '2',
        type: 'TRANSFER',
        amount: '450000',
        nameorig: 'C1000009',
        oldbalanceorg: '500000',
        namedest: 'C9999888',
        oldbalancedest: '10000',
      });
    }
  };

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      {/* SECTION A & B: DUAL INPUT ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION A: USER TRANSACTION HISTORY UPLOAD (4 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">User History File</h2>
              <p className="text-[11px] text-slate-500">Upload history for the selected profile; ML2 retrains immediately.</p>
            </div>
          </div>

          <form onSubmit={handleFileUpload} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Active Profile ID</label>
              <input
                type="text"
                value={activeUser}
                onChange={(e) => onActiveUserChange(e.target.value)}
                placeholder="Enter profile ID"
                className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                required
              />
            </div>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 text-center hover:border-blue-400 transition-colors bg-slate-50/50">
              <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <label className="block text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer">
                <span>Select CSV or Excel File</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <p className="text-[10px] text-slate-500 mt-1 truncate">
                {uploadFile ? uploadFile.name : 'Accepted: .csv, .xlsx, .xls'}
              </p>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <span>Required columns:</span>
              <span className="font-mono text-[10px] text-slate-700">type, amount, nameOrig, oldbalanceOrg...</span>
            </div>

            <button
              type="submit"
              disabled={!uploadFile || uploading}
              className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white transition-all cursor-pointer ${
                uploadFile && !uploading
                  ? 'bg-blue-600 hover:bg-blue-700 shadow-sm'
                  : 'bg-slate-300 cursor-not-allowed'
              }`}
            >
              {uploading ? 'Validating & Replacing History...' : 'Upload & Replace Active History'}
            </button>
          </form>

          {/* Validation Feedback */}
          {uploadStatus && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                uploadStatus.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {uploadStatus.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
                <span>{uploadStatus.message}</span>
              </div>
              {uploadStatus.records && (
                <p className="text-[11px] mt-1 text-emerald-700">
                  Validated {uploadStatus.records.toLocaleString()} rows. ML2 was retrained using this history and the Fraud.csv baseline.
                </p>
              )}
            </div>
          )}
        </div>

        {/* SECTION B: NEW TRANSACTION INPUT (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Evaluate New Transaction</h2>
              <p className="text-[11px] text-slate-500">Submits to Random Forest, Isolation Forest & Rule Engine</p>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[10px] text-slate-400 font-semibold uppercase">Presets:</span>
              <button
                type="button"
                onClick={() => loadPreset('suspicious')}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 text-[11px] font-medium text-slate-700 hover:text-blue-700 cursor-pointer"
              >
                Suspicious C1000009
              </button>
              <button
                type="button"
                onClick={() => loadPreset('normal')}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-emerald-50 text-[11px] font-medium text-slate-700 hover:text-emerald-700 cursor-pointer"
              >
                Standard Payment
              </button>
              <button
                type="button"
                onClick={() => loadPreset('large_cashout')}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-red-50 text-[11px] font-medium text-slate-700 hover:text-red-700 cursor-pointer"
              >
                High Transfer
              </button>
            </div>
          </div>

          <form onSubmit={handleAssess} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Type */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Transaction Type</label>
                <select
                  value={txForm.type}
                  onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                  required
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 bg-white text-slate-800 font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">Select type</option>
                  <option value="CASH_IN">CASH_IN</option>
                  <option value="PAYMENT">PAYMENT</option>
                  <option value="CASH_OUT">CASH_OUT</option>
                  <option value="TRANSFER">TRANSFER</option>
                  <option value="DEBIT">DEBIT</option>
                </select>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={txForm.amount}
                  onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              {/* Step */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Simulation Step</label>
                <input
                  type="number"
                  value={txForm.step}
                  onChange={(e) => setTxForm({ ...txForm, step: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Origin Account */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Origin Account (nameOrig)</label>
                <input
                  type="text"
                  value={txForm.nameorig}
                  onChange={(e) => setTxForm({ ...txForm, nameorig: e.target.value })}
                  placeholder="e.g. C1000009"
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              {/* Origin Old Balance */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Origin Old Balance ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={txForm.oldbalanceorg}
                  onChange={(e) => setTxForm({ ...txForm, oldbalanceorg: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              {/* Destination Account */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Destination Account (nameDest)</label>
                <input
                  type="text"
                  value={txForm.namedest}
                  onChange={(e) => setTxForm({ ...txForm, namedest: e.target.value })}
                  placeholder="e.g. C9000013"
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              {/* Destination Old Balance */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Destination Old Balance ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={txForm.oldbalancedest}
                  onChange={(e) => setTxForm({ ...txForm, oldbalancedest: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {assessError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {assessError}
              </div>
            )}

            <button
              type="submit"
              disabled={assessing}
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {assessing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Executing Detection Engines (ML1, ML2, Rules)...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  <span>Analyse Transaction Risk</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* SECTION D: EVALUATION RESULTS INTERFACE */}
      {assessment && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Multi-Model Assessment Dossier</span>
              <h3 className="text-lg font-bold text-slate-900">
                Transaction Risk Assessment: {assessment.transaction.nameorig} → {assessment.transaction.namedest}
              </h3>
            </div>

            {/* Seamless Investigation Handoff Button */}
            <button
              onClick={() => onProceedToInvestigation(assessment.transaction, assessment)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all cursor-pointer"
            >
              <span>Investigate Findings in Tab 3</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Top Score Banner */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            {/* Unified Risk Score Meter */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white border-4 border-slate-200 flex items-center justify-center font-mono font-extrabold text-xl text-slate-900 shrink-0">
                {assessment.unified_result.risk_score}
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Unified Risk Score</span>
                <div className="text-base font-extrabold text-slate-900">{assessment.unified_result.risk_score} / 100</div>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border mt-0.5 ${
                    assessment.unified_result.risk_level === 'CRITICAL'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : assessment.unified_result.risk_level === 'HIGH'
                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                      : assessment.unified_result.risk_level === 'MEDIUM'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {assessment.unified_result.risk_level} RISK
                </span>
              </div>
            </div>

            {/* Random Forest (ML1) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Random Forest (ML1, pre-trained)</span>
              <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {assessment.ml1_result.risk_score} / 100
              </div>
              <p className="text-[11px] text-slate-500">
                Fraud Prob: {(assessment.ml1_result.fraud_probability * 100).toFixed(1)}% | {assessment.ml1_result.prediction}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">History uploads do not retrain ML1 because they contain no isFraud labels.</p>
            </div>

            {/* Isolation Forest (ML2) */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-400">Isolation Forest (ML2)</span>
                {assessment.ml2_result.retrained && (
                  <span className="text-[9px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                    Retrained
                  </span>
                )}
              </div>
              <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {assessment.ml2_result.risk_score} / 100
              </div>
              <p className="text-[11px] text-slate-500">
                Score: {assessment.ml2_result.decision_function.toFixed(4)} | {assessment.ml2_result.prediction}
              </p>
            </div>

            {/* Rule Engine */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <span className="text-[10px] font-bold uppercase text-slate-400">Rule Engine</span>
              <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {assessment.rule_result.risk_score} / 100
              </div>
              <p className="text-[11px] text-slate-500 truncate" title={assessment.rule_result.explanation}>
                {assessment.rule_result.triggered_rules.length > 0
                  ? assessment.rule_result.triggered_rules.join(', ')
                  : 'No rules triggered'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION E & F: HISTORY ANALYTICS & AI DEFENDER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION E: PANDAS USER HISTORY ANALYTICS (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">User History Analytics</h3>
              <p className="text-[11px] text-slate-500">Computed via Pandas from active <code className="font-mono text-slate-700">user_history.xlsx</code></p>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600">
              {analytics?.total_transactions.toLocaleString() || 1200} Records
            </span>
          </div>

          {analytics && (
            <div className="space-y-4">
              {/* Summary Numbers */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Avg Amount</span>
                  <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                    ${analytics.average_transaction_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Unique Destinations</span>
                  <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                    {analytics.unique_destinations_count}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Total Portfolio</span>
                  <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                    ${analytics.total_volume.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              {/* Top 5 Destinations Table */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Top 5 Most Frequent Destination Accounts
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="py-2 px-3">Destination Account</th>
                        <th className="py-2 px-3 text-right">Transfer Frequency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {analytics.top_five_destinations.map((d, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-800">{d.namedest}</td>
                          <td className="py-2 px-3 text-right text-slate-600">{d.transfer_count} transfers</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Account Frequency Search */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="text"
                    value={searchAccount}
                    onChange={(e) => setSearchAccount(e.target.value)}
                    placeholder="Enter account ID (e.g. C1000009)"
                    className="flex-1 text-xs rounded-lg border border-slate-200 p-2 font-mono text-slate-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => loadAnalytics(searchAccount)}
                    className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 cursor-pointer"
                  >
                    Query Frequency
                  </button>
                </div>

                {analytics.account_analysis && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    {analytics.account_analysis.error ? (
                      <span className="text-slate-500">{analytics.account_analysis.error}</span>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                        <div>
                          <span className="text-[10px] text-slate-400 block">TOTAL TX:</span>
                          <strong>{analytics.account_analysis.total_transactions}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">INCOMING:</span>
                          <strong>{analytics.account_analysis.incoming_transactions} (${analytics.account_analysis.incoming_amount?.toLocaleString()})</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">OUTGOING:</span>
                          <strong>{analytics.account_analysis.outgoing_transactions} (${analytics.account_analysis.outgoing_amount?.toLocaleString()})</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">ACCOUNT:</span>
                          <strong>{analytics.account_analysis.account_id}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION F: AI DEFENDER CHATBOT (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col h-[520px]">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">AI Defender Assistant</h3>
              <p className="text-[11px] text-slate-500">Grounded LangGraph agent with real model context</p>
            </div>
          </div>

          {/* Quick Questions Chips */}
          <div className="py-2 flex flex-wrap gap-1.5 border-b border-slate-100">
            {[
              'Why was this transaction flagged?',
              'Which components identified unusual behaviour?',
              'What evidence supports this risk assessment?',
              'Why did the models disagree?',
            ].map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(q)}
                disabled={chatLoading}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 transition-colors cursor-pointer text-left truncate max-w-full"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Messages Log */}
          <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1 text-xs">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[9px] font-bold text-slate-400 uppercase mb-0.5">
                  {msg.sender === 'user' ? 'Investigator' : 'AI Defender'}
                </span>
                <div
                  className={`p-3 rounded-xl max-w-[90%] leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-none'
                      : 'bg-slate-50 text-slate-800 border border-slate-200 rounded-tl-none whitespace-pre-wrap'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>AI Defender is evaluating evidence...</span>
              </div>
            )}
          </div>

          {/* Input Box */}
          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendMessage();
              }}
              placeholder="Ask AI Defender about this transaction..."
              className="flex-1 text-xs rounded-lg border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={chatLoading || !chatInput.trim()}
              className="p-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-200 cursor-pointer transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
