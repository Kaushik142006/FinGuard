import React, { useState, useRef, useCallback } from 'react';
import {
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Download,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  BarChart3,
  Layers,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { batchScreenTransactions, getBatchExcelUrl, getBatchPdfUrl } from '../api/client';

// ─── Types ───────────────────────────────────────────────────────────────────

interface BatchSummary {
  total_uploaded: number;
  total_processed: number;
  total_failed: number;
  total_suspicious: number;
  total_safe: number;
  total_amount: number;
  suspicious_amount: number;
  safe_amount: number;
  rf_suspicious: number;
  rf_safe: number;
  rule_suspicious: number;
  rule_safe: number;
  generated_at: string;
}

interface BatchResultRow {
  row_num: number;
  status: 'ok' | 'error';
  error?: string;
  type: string;
  amount: number | null;
  nameorig: string;
  oldbalanceorg: number | null;
  newbalanceorig: number | null;
  namedest: string;
  oldbalancedest: number | null;
  newbalancedest: number | null;
  rf_risk_score: number | null;
  rf_prediction: string;
  rule_risk_score: number | null;
  rule_prediction: string;
  rule_risk_level: string;
  rule_triggered: string;
  unified_risk_score: number | null;
  unified_risk_level: string;
  unified_prediction: string;
  is_suspicious: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmtCurr = (v: number | null | undefined): string => {
  if (v == null || isNaN(v)) return 'N/A';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(v);
};

const fmtNum = (v: number | null | undefined, dp = 2): string => {
  if (v == null || isNaN(v)) return 'N/A';
  return v.toFixed(dp);
};

const riskColor = (level: string): string => {
  const l = (level || '').toUpperCase();
  if (l === 'CRITICAL') return 'text-red-700 bg-red-50 border-red-200';
  if (l === 'HIGH') return 'text-orange-700 bg-orange-50 border-orange-200';
  if (l === 'MEDIUM') return 'text-blue-700 bg-blue-50 border-blue-200';
  return 'text-green-700 bg-green-50 border-green-200';
};

const predBadge = (pred: string): React.ReactNode => {
  const isUnusual = pred === 'UNUSUAL';
  return (
    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
      isUnusual ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'
    }`}>
      {pred || 'N/A'}
    </span>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const StatCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  icon?: React.ReactNode;
}> = ({ label, value, sub, color = 'text-slate-900', icon }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-1 shadow-sm">
    <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
      {icon && <span className="text-slate-400">{icon}</span>}
      {label}
    </div>
    <div className={`text-2xl font-bold ${color} leading-tight`}>{value}</div>
    {sub && <div className="text-xs text-slate-400">{sub}</div>}
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

export const Tab5BatchScreening: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BatchResultRow[] | null>(null);
  const [summary, setSummary] = useState<BatchSummary | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'suspicious' | 'safe' | 'error'>('all');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── File selection ─────────────────────────────────────────────────────
  const handleFileSelect = useCallback((f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    if (!['csv', 'xlsx', 'xls'].includes(ext)) {
      setError('Unsupported file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }
    setFile(f);
    setError(null);
    setResults(null);
    setSummary(null);
    setSessionId(null);
    setProgress(0);
  }, []);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFileSelect(f);
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFileSelect(f);
  };

  // ── Run investigation ──────────────────────────────────────────────────
  const runInvestigation = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    setResults(null);
    setSummary(null);
    setSessionId(null);
    setProgress(10);

    // Animate progress during upload
    const progressInterval = setInterval(() => {
      setProgress((p) => Math.min(p + 5, 85));
    }, 400);

    try {
      const data = await batchScreenTransactions(file);
      clearInterval(progressInterval);
      setProgress(100);

      setResults(data.results || []);
      setSummary(data.summary || null);
      setSessionId(data.session_id || null);
    } catch (err: any) {
      clearInterval(progressInterval);
      setError(err.message || 'Batch processing failed. Please check the file and retry.');
    } finally {
      setIsProcessing(false);
      clearInterval(progressInterval);
    }
  };

  const reset = () => {
    setFile(null);
    setResults(null);
    setSummary(null);
    setSessionId(null);
    setError(null);
    setProgress(0);
    setShowAllRows(false);
    setFilterMode('all');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Filtered rows ──────────────────────────────────────────────────────
  const filteredRows = results
    ? results.filter((r) => {
        if (filterMode === 'suspicious') return r.is_suspicious && r.status === 'ok';
        if (filterMode === 'safe') return !r.is_suspicious && r.status === 'ok';
        if (filterMode === 'error') return r.status === 'error';
        return true;
      })
    : [];

  const displayedRows = showAllRows ? filteredRows : filteredRows.slice(0, 50);

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-full space-y-6">

      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-bold text-slate-900">Batch Transaction Screening</h2>
          </div>
          <p className="text-sm text-slate-500 max-w-2xl">
            Upload an Excel or CSV file containing multiple transactions. Each row is screened
            independently through the <strong>Random Forest (ML1)</strong> and the{' '}
            <strong>Rule-Based Engine</strong>. Results are combined into a unified risk
            classification and exported as a downloadable Excel workbook and PDF report.
          </p>
        </div>
        {results && (
          <button
            onClick={reset}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New Upload
          </button>
        )}
      </div>

      {/* ── Required Columns Info ─────────────────────────────────────── */}
      {!results && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-800 space-y-1">
            <div className="font-semibold mb-1">Required columns in your upload file:</div>
            <div className="flex flex-wrap gap-1.5">
              {['type', 'amount', 'nameOrig', 'oldbalanceOrg', 'nameDest', 'oldbalanceDest'].map((col) => (
                <code key={col} className="px-1.5 py-0.5 bg-blue-100 border border-blue-200 rounded text-[11px] font-mono">
                  {col}
                </code>
              ))}
            </div>
            <div className="text-blue-600 mt-1">
              The system automatically calculates <code className="font-mono bg-blue-100 px-1 rounded">newbalanceOrig</code> and{' '}
              <code className="font-mono bg-blue-100 px-1 rounded">newbalanceDest</code> — do not include them.
            </div>
          </div>
        </div>
      )}

      {/* ── Upload Zone ───────────────────────────────────────────────── */}
      {!results && (
        <div
          className={`border-2 border-dashed rounded-xl transition-all ${
            isDragOver
              ? 'border-blue-400 bg-blue-50'
              : file
              ? 'border-emerald-400 bg-emerald-50'
              : 'border-slate-300 bg-slate-50 hover:border-slate-400'
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
          onClick={() => !file && fileInputRef.current?.click()}
          style={{ cursor: file ? 'default' : 'pointer' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={onInputChange}
          />

          <div className="p-8 flex flex-col items-center gap-3 text-center">
            {file ? (
              <>
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                  <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <div className="font-semibold text-slate-800 text-sm">{file.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {(file.size / 1024).toFixed(1)} KB &bull; Ready to process
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  Change file
                </button>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center">
                  <Upload className="w-6 h-6 text-slate-500" />
                </div>
                <div>
                  <div className="font-semibold text-slate-700 text-sm">Drop your file here</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    or click to browse — Excel (.xlsx, .xls) or CSV (.csv)
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Run Button ────────────────────────────────────────────────── */}
      {!results && file && (
        <button
          onClick={runInvestigation}
          disabled={isProcessing}
          className="w-full py-3 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          {isProcessing ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Processing transactions…
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4" />
              Run Batch Investigation
            </>
          )}
        </button>
      )}

      {/* ── Progress Bar ─────────────────────────────────────────────── */}
      {isProcessing && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Screening transactions through ML engines…</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">
            Running Random Forest predictions and Rule-Based Engine evaluations in sequence…
          </p>
        </div>
      )}

      {/* ── Error ────────────────────────────────────────────────────── */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm text-red-700">
            <div className="font-semibold mb-0.5">Processing Error</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {/* ── Results ────────────────────────────────────────────────────── */}
      {results && summary && (
        <div className="space-y-6">

          {/* Success banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="flex-1">
              <div className="text-sm font-semibold text-emerald-800">
                Batch screening complete — {summary.total_uploaded} transactions processed
              </div>
              <div className="text-xs text-emerald-600 mt-0.5">
                File: <span className="font-mono">{file?.name}</span> &bull; Completed at: {summary.generated_at}
              </div>
            </div>
          </div>

          {/* ── Summary Cards ──────────────────────────────────────────── */}
          <div>
            <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-500" />
              Screening Summary
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard
                label="Transactions Uploaded"
                value={summary.total_uploaded.toLocaleString()}
                sub={`${summary.total_processed} successfully processed`}
                icon={<Layers className="w-3.5 h-3.5" />}
              />
              <StatCard
                label="Suspicious Detected"
                value={summary.total_suspicious.toLocaleString()}
                sub={`${summary.total_processed > 0 ? ((summary.total_suspicious / summary.total_processed) * 100).toFixed(1) : 0}% of processed`}
                color="text-red-700"
                icon={<ShieldAlert className="w-3.5 h-3.5" />}
              />
              <StatCard
                label="Safe Transactions"
                value={summary.total_safe.toLocaleString()}
                sub={`${summary.total_processed > 0 ? ((summary.total_safe / summary.total_processed) * 100).toFixed(1) : 0}% of processed`}
                color="text-green-700"
                icon={<ShieldCheck className="w-3.5 h-3.5" />}
              />
              <StatCard
                label="Total Amount"
                value={fmtCurr(summary.total_amount)}
                sub="All processed transactions"
                icon={<BarChart3 className="w-3.5 h-3.5" />}
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              <StatCard
                label="Suspicious Amount"
                value={fmtCurr(summary.suspicious_amount)}
                sub="Total at-risk value"
                color="text-red-700"
              />
              <StatCard
                label="Safe Amount"
                value={fmtCurr(summary.safe_amount)}
                sub="Total clean value"
                color="text-green-700"
              />
              <StatCard
                label="RF Flagged"
                value={summary.rf_suspicious.toLocaleString()}
                sub={`${summary.rf_safe} classified safe`}
                icon={<BarChart3 className="w-3.5 h-3.5" />}
              />
              <StatCard
                label="Rules Flagged"
                value={summary.rule_suspicious.toLocaleString()}
                sub={`${summary.rule_safe} classified safe`}
                icon={<BarChart3 className="w-3.5 h-3.5" />}
              />
            </div>
          </div>

          {/* ── Detection Engine Summary ──────────────────────────────── */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4">Detection Engine Breakdown</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* RF */}
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <div className="text-xs font-bold text-slate-600 mb-2 uppercase tracking-wide">Random Forest (ML1)</div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Suspicious</span>
                    <span className="font-bold text-red-600">{summary.rf_suspicious}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Safe</span>
                    <span className="font-bold text-green-600">{summary.rf_safe}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-red-400 rounded-full"
                      style={{ width: `${summary.total_processed > 0 ? (summary.rf_suspicious / summary.total_processed) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
              {/* Rule */}
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <div className="text-xs font-bold text-slate-600 mb-2 uppercase tracking-wide">Rule-Based Engine</div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Suspicious</span>
                    <span className="font-bold text-red-600">{summary.rule_suspicious}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Safe</span>
                    <span className="font-bold text-green-600">{summary.rule_safe}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-orange-400 rounded-full"
                      style={{ width: `${summary.total_processed > 0 ? (summary.rule_suspicious / summary.total_processed) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
              {/* Unified */}
              <div className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                <div className="text-xs font-bold text-blue-700 mb-2 uppercase tracking-wide">Unified Final Result</div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-blue-500">Suspicious</span>
                    <span className="font-bold text-red-600">{summary.total_suspicious}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-blue-500">Safe</span>
                    <span className="font-bold text-green-600">{summary.total_safe}</span>
                  </div>
                  <div className="w-full h-1.5 bg-blue-200 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-red-500 rounded-full"
                      style={{ width: `${summary.total_processed > 0 ? (summary.total_suspicious / summary.total_processed) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Download Buttons ──────────────────────────────────────── */}
          {sessionId && (
            <div className="flex flex-wrap gap-3">
              <a
                href={getBatchExcelUrl(sessionId)}
                download
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-all shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download Excel Report
              </a>
              <a
                href={getBatchPdfUrl(sessionId)}
                download
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-all shadow-sm"
              >
                <FileText className="w-4 h-4" />
                Download PDF Report
              </a>
            </div>
          )}

          {/* ── Results Table ─────────────────────────────────────────── */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Complete Transaction Results</h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  {filteredRows.length} of {results.length} rows displayed
                </div>
              </div>
              {/* Filter tabs */}
              <div className="flex gap-1.5">
                {(['all', 'suspicious', 'safe', 'error'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => { setFilterMode(mode); setShowAllRows(false); }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer border ${
                      filterMode === mode
                        ? mode === 'suspicious'
                          ? 'bg-red-600 text-white border-red-600'
                          : mode === 'safe'
                          ? 'bg-green-600 text-white border-green-600'
                          : mode === 'error'
                          ? 'bg-yellow-500 text-white border-yellow-500'
                          : 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {mode === 'all' ? `All (${results.length})` :
                     mode === 'suspicious' ? `Suspicious (${results.filter(r => r.is_suspicious && r.status === 'ok').length})` :
                     mode === 'safe' ? `Safe (${results.filter(r => !r.is_suspicious && r.status === 'ok').length})` :
                     `Errors (${results.filter(r => r.status === 'error').length})`}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">#</th>
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Type</th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Amount</th>
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Origin</th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Old Orig Bal</th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">New Orig Bal</th>
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Destination</th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Old Dest Bal</th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">New Dest Bal</th>
                    <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">RF Score</th>
                    <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">RF Result</th>
                    <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Rule Score</th>
                    <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Rule Result</th>
                    <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedRows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-8 text-center text-slate-400">
                        No results match the current filter.
                      </td>
                    </tr>
                  ) : (
                    displayedRows.map((row) => {
                      const rowBg =
                        row.status === 'error'
                          ? 'bg-yellow-50'
                          : row.is_suspicious
                          ? 'bg-red-50/60'
                          : 'bg-green-50/30';
                      return (
                        <tr key={row.row_num} className={`${rowBg} hover:brightness-95 transition-all`}>
                          <td className="px-3 py-2 font-mono text-slate-500">{row.row_num}</td>
                          <td className="px-3 py-2 font-semibold text-slate-700">{row.type || '—'}</td>
                          <td className="px-3 py-2 text-right font-mono">{fmtCurr(row.amount)}</td>
                          <td className="px-3 py-2 font-mono text-slate-600 max-w-[100px] truncate">{row.nameorig || '—'}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">{fmtCurr(row.oldbalanceorg)}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">{fmtCurr(row.newbalanceorig)}</td>
                          <td className="px-3 py-2 font-mono text-slate-600 max-w-[100px] truncate">{row.namedest || '—'}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">{fmtCurr(row.oldbalancedest)}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">{fmtCurr(row.newbalancedest)}</td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'error' ? (
                              <span className="text-yellow-600 font-bold">ERR</span>
                            ) : (
                              <span className={`font-mono font-semibold ${(row.rf_risk_score ?? 0) >= 50 ? 'text-red-600' : 'text-green-700'}`}>
                                {fmtNum(row.rf_risk_score)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">{predBadge(row.rf_prediction)}</td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'error' ? (
                              <span className="text-yellow-600 font-bold">ERR</span>
                            ) : (
                              <span className={`font-mono font-semibold ${(row.rule_risk_score ?? 0) >= 50 ? 'text-red-600' : 'text-green-700'}`}>
                                {fmtNum(row.rule_risk_score)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">{predBadge(row.rule_prediction)}</td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'error' ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-yellow-50 text-yellow-700 border border-yellow-200">
                                ERROR
                              </span>
                            ) : (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                row.unified_prediction === 'UNUSUAL'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-green-50 text-green-700 border-green-200'
                              }`}>
                                {row.unified_prediction}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Show more / less */}
            {filteredRows.length > 50 && (
              <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Showing {displayedRows.length} of {filteredRows.length} rows
                </span>
                <button
                  onClick={() => setShowAllRows(!showAllRows)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  {showAllRows ? (
                    <><ChevronUp className="w-3.5 h-3.5" /> Show fewer</>
                  ) : (
                    <><ChevronDown className="w-3.5 h-3.5" /> Show all {filteredRows.length} rows</>
                  )}
                </button>
              </div>
            )}

            {/* Error rows detail */}
            {summary.total_failed > 0 && (
              <div className="px-5 py-3 border-t border-yellow-200 bg-yellow-50">
                <div className="flex items-center gap-2 text-xs text-yellow-700 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {summary.total_failed} row(s) could not be processed due to validation errors.
                  Use the "Errors" filter above to inspect them. Failed rows are excluded from summary statistics.
                </div>
              </div>
            )}
          </div>

          {/* ── Download Buttons (bottom repeat) ─────────────────────── */}
          {sessionId && (
            <div className="flex flex-wrap gap-3 pb-4">
              <a
                href={getBatchExcelUrl(sessionId)}
                download
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-all shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download Excel Report
              </a>
              <a
                href={getBatchPdfUrl(sessionId)}
                download
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-all shadow-sm"
              >
                <FileText className="w-4 h-4" />
                Download PDF Report
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Tab5BatchScreening;
