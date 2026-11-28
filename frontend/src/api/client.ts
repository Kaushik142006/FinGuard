import {
  HealthStatus,
  OverviewMetrics,
  TransactionPayload,
  AssessmentResponse,
  HistoryAnalytics,
  NetworkGraphData,
  CircularTransfersData,
  MultiIntermediaryData,
  MuleAccountsData,
  AccountExplorationData,
  InvestigationResult,
  CaseSummaryItem,
  CaseDetail
} from '../types';

const API_BASE = '/api';

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function fetchOverview(): Promise<OverviewMetrics> {
  const res = await fetch(`${API_BASE}/overview`);
  if (!res.ok) throw new Error('Failed to fetch overview metrics');
  return res.json();
}

export async function uploadHistoryFile(file: File, userId: string): Promise<any> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('user_id', userId);
  const res = await fetch(`${API_BASE}/tab1/upload-history`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
    throw new Error(err.detail || 'Upload failed');
  }
  return res.json();
}

export async function fetchHistoryAnalytics(accountId?: string): Promise<HistoryAnalytics> {
  const url = accountId
    ? `${API_BASE}/tab1/history-analytics?account_id=${encodeURIComponent(accountId)}`
    : `${API_BASE}/tab1/history-analytics`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch history analytics');
  return res.json();
}

export async function assessTransaction(tx: TransactionPayload): Promise<AssessmentResponse> {
  const res = await fetch(`${API_BASE}/tab1/assess-transaction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tx),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Assessment failed' }));
    throw new Error(err.detail || 'Assessment failed');
  }
  return res.json();
}

export async function sendAIDefenderMessage(payload: {
  thread_id?: string;
  message: string;
  ml1_result?: any;
  ml2_result?: any;
  rule_result?: any;
  unified_result?: any;
}): Promise<{ thread_id: string; reply: string }> {
  const res = await fetch(`${API_BASE}/tab1/ai-defender-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('AI Defender chat request failed');
  return res.json();
}

// Tab 2 API
export async function fetchAccountRelationships(accountId: string): Promise<NetworkGraphData> {
  const res = await fetch(`${API_BASE}/tab2/account-relationships?account_id=${encodeURIComponent(accountId)}`);
  if (!res.ok) throw new Error('Failed to fetch account relationships');
  return res.json();
}

export async function fetchCircularTransfers(accountId: string): Promise<CircularTransfersData> {
  const res = await fetch(`${API_BASE}/tab2/circular-transfers?account_id=${encodeURIComponent(accountId)}`);
  if (!res.ok) throw new Error('Failed to fetch circular transfers');
  return res.json();
}

export async function fetchMultiIntermediary(startAccount: string, targetAccount: string): Promise<MultiIntermediaryData> {
  const res = await fetch(
    `${API_BASE}/tab2/multi-intermediary?start_account=${encodeURIComponent(startAccount)}&target_account=${encodeURIComponent(targetAccount)}`
  );
  if (!res.ok) throw new Error('Failed to fetch multi-intermediary path');
  return res.json();
}

export async function fetchMuleAccounts(minAmount = 100000, timeWindow = 1): Promise<MuleAccountsData> {
  const res = await fetch(`${API_BASE}/tab2/mule-accounts?minimum_incoming_amount=${minAmount}&time_window_steps=${timeWindow}`);
  if (!res.ok) throw new Error('Failed to fetch mule accounts');
  return res.json();
}

export async function fetchAccountExploration(accountId: string): Promise<AccountExplorationData> {
  const res = await fetch(`${API_BASE}/tab2/account-explore?account_id=${encodeURIComponent(accountId)}`);
  if (!res.ok) throw new Error('Failed to explore account');
  return res.json();
}

// Tab 3 API
export async function runInvestigation(tx: any, unifiedRes: any, stepWindow = 2): Promise<InvestigationResult> {
  const res = await fetch(`${API_BASE}/tab3/investigate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction: tx,
      unified_result: unifiedRes,
      step_window: stepWindow
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Investigation failed' }));
    throw new Error(err.detail || 'Investigation failed');
  }
  return res.json();
}

// Tab 4 API
export async function createCase(investigationResult: any): Promise<{ success: boolean; case_id: string }> {
  const res = await fetch(`${API_BASE}/tab4/create-case`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ investigation_result: investigationResult }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to create case' }));
    throw new Error(err.detail || 'Failed to create case');
  }
  return res.json();
}

export async function fetchCaseDashboard(): Promise<CaseSummaryItem[]> {
  const res = await fetch(`${API_BASE}/tab4/dashboard`);
  if (!res.ok) throw new Error('Failed to fetch cases dashboard');
  return res.json();
}

export async function fetchCaseDetails(caseId: string): Promise<CaseDetail> {
  const res = await fetch(`${API_BASE}/tab4/cases/${encodeURIComponent(caseId)}`);
  if (!res.ok) throw new Error('Failed to fetch case details');
  return res.json();
}

export async function recordCaseDecision(caseId: string, decision: 'Suspicious' | 'Legitimate' | 'Inconclusive'): Promise<any> {
  const res = await fetch(`${API_BASE}/tab4/cases/${encodeURIComponent(caseId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  });
  if (!res.ok) throw new Error('Failed to record case decision');
  return res.json();
}

export async function fetchCaseTextReport(caseId: string): Promise<{ case_id: string; report_text: string }> {
  const res = await fetch(`${API_BASE}/tab4/cases/${encodeURIComponent(caseId)}/report/text`);
  if (!res.ok) throw new Error('Failed to fetch case text report');
  return res.json();
}

export function getCasePdfUrl(caseId: string): string {
  return `${API_BASE}/tab4/cases/${encodeURIComponent(caseId)}/report/pdf`;
}

// Tab 5 API — Batch Transaction Screening
export async function batchScreenTransactions(file: File): Promise<any> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/tab5/batch-screen`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Batch screening failed' }));
    throw new Error(err.detail || 'Batch screening failed');
  }
  return res.json();
}

export function getBatchExcelUrl(sessionId: string): string {
  return `${API_BASE}/tab5/download-excel/${encodeURIComponent(sessionId)}`;
}

export function getBatchPdfUrl(sessionId: string): string {
  return `${API_BASE}/tab5/download-pdf/${encodeURIComponent(sessionId)}`;
}
