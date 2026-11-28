export interface HealthStatus {
  status: string;
  system: string;
  active_user: string | null;
  history_file_exists: boolean;
  cases_count: number;
}

export interface OverviewMetrics {
  metrics: {
    total_transactions_processed: number;
    total_transaction_volume: number;
    average_transaction_amount: number;
    max_transaction_amount: number;
    unique_origin_accounts: number;
    unique_destination_accounts: number;
    total_cases_created: number;
    flagged_anomalies_count: number;
  };
  risk_distribution: Record<string, number>;
  decisions_count: Record<string, number>;
  transaction_type_breakdown: Record<string, number>;
  recent_cases: Array<{
    case_id: string;
    created_at: string;
    decision: string;
    triggering_sender: string;
    triggering_destination: string;
    triggering_amount: number;
    triggering_type: string;
    risk_score: number;
    risk_level: string;
    suspicious_patterns: number;
  }>;
  amount_percentiles: {
    median: number;
    p95: number;
    p99: number;
  };
}

export interface TransactionPayload {
  user_id?: string;
  step?: number;
  type: string;
  amount: number;
  nameorig: string;
  oldbalanceorg: number;
  namedest: string;
  oldbalancedest: number;
}

export interface ML1Result {
  risk_score: number;
  fraud_probability: number;
  prediction: string;
}

export interface ML2Result {
  risk_score: number;
  decision_function: number;
  prediction: string;
  retrained?: boolean;
}

export interface RuleResult {
  risk_score: number;
  risk_level: string;
  prediction: string;
  triggered_rules: string[];
  explanation: string;
}

export interface UnifiedResult {
  risk_score: number;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  prediction: 'USUAL' | 'UNUSUAL';
  agreement?: boolean;
  detector_scores?: {
    random_forest: ML1Result;
    isolation_forest: ML2Result;
    rule_engine: RuleResult;
  };
  contributing_factors?: string[];
  explanation?: string;
}

export interface AssessmentResponse {
  transaction: TransactionPayload;
  ml1_result: ML1Result;
  ml2_result: ML2Result;
  rule_result: RuleResult;
  unified_result: UnifiedResult;
}

export interface HistoryAnalytics {
  unique_destinations_count: number;
  unique_destinations_sample: string[];
  top_five_destinations: Array<{ namedest: string; transfer_count: number }>;
  top_five_largest_transactions: Array<{ nameorig: string; namedest: string; amount: number; type: string }>;
  average_transaction_amount: number;
  total_transactions: number;
  total_volume: number;
  account_analysis?: {
    account_id?: string;
    total_transactions?: number;
    incoming_transactions?: number;
    outgoing_transactions?: number;
    incoming_amount?: number;
    outgoing_amount?: number;
    error?: string;
  };
}

export interface NetworkGraphData {
  account_id: string;
  total_accounts: number;
  total_transfers: number;
  nodes: Array<{ id: string; label: string }>;
  edges: Array<{ id: string; source: string; target: string; amount: number; step: number }>;
}

export interface CircularTransfersData {
  account_id: string;
  cycles_found_count: number;
  cycles: Array<{
    cycle_number: number;
    cycle_path: string;
    accounts: string[];
    transactions: Array<{
      step: number;
      nameorig: string;
      namedest: string;
      amount: number;
      cycle_number?: number;
    }>;
  }>;
}

export interface MultiIntermediaryData {
  start_account: string;
  target_account: string;
  hops: number;
  path_chain: string[];
  transfers: Array<{
    step: number;
    nameorig: string;
    namedest: string;
    amount: number;
  }>;
}

export interface MuleAlertItem {
  account: string;
  incoming_step: number;
  incoming_amount: number;
  incoming_count: number;
  outgoing_step: number;
  outgoing_amount: number;
}

export interface MuleAccountsData {
  minimum_incoming_amount: number;
  time_window_steps: number;
  total_alerts: number;
  alerts: MuleAlertItem[];
}

export interface AccountExplorationData {
  account_id: string;
  total_incoming_amount: number;
  total_outgoing_amount: number;
  incoming_count: number;
  outgoing_count: number;
  connected_accounts_count: number;
  connected_accounts: string[];
  incoming_transactions: Array<{
    step: number;
    amount: number;
    nameorig: string;
    namedest: string;
    direction?: string;
  }>;
  outgoing_transactions: Array<{
    step: number;
    amount: number;
    nameorig: string;
    namedest: string;
    direction?: string;
  }>;
}

export interface InvestigationResult {
  triggering_transaction: Array<{
    step?: number;
    nameorig?: string;
    namedest?: string;
    amount?: number;
    type?: string;
    unified_risk_score?: number;
    unified_risk_level?: string;
    random_forest_result?: any;
    isolation_forest_result?: any;
    rule_engine_result?: any;
  }>;
  associated_activity: Array<{
    step: number;
    nameorig: string;
    namedest: string;
    amount: number;
  }>;
  connected_accounts: string[];
  suspicious_sequences: Array<{
    pattern: string;
    account: string;
    step: number;
    transaction_count: number;
    total_amount: number;
    details: string;
    amount?: number;
    direction?: string;
    description?: string;
  }>;
  evidence: Array<{
    step: number;
    nameorig: string;
    namedest: string;
    amount: number;
    evidence_category: string;
    relevance_note?: string;
  }>;
  timeline: Array<{
    step: number;
    transaction?: string;
    nameorig: string;
    namedest: string;
    amount: number;
    type?: string;
    event: string;
    evidence_category: string;
  }>;
  evidence_classification: {
    confirmed_facts: {
      transaction_records?: any[];
      account_ids?: string[];
      transaction_amounts?: {
        triggering_amount?: number;
        total_associated_amount?: number;
        total_evidence_amount?: number;
      };
      transaction_steps?: number[];
    };
    detected_patterns: {
      rapid_fund_forwarding?: any[];
      multiple_incoming_transfers?: any[];
      fund_splitting?: any[];
      repeated_transfers?: any[];
      all_patterns?: any[];
    };
    risk_indicators: {
      unified_risk_score?: number;
      unified_risk_level?: string;
      random_forest_prediction?: any;
      isolation_forest_prediction?: any;
      rule_engine_result?: any;
    };
    missing_investigation_information?: string[];
    supporting_evidence?: any[];
    contradicting_evidence?: any[];
  };
}

export interface CaseSummaryItem {
  case_id: string;
  created_at: string;
  decision: string;
  triggering_sender: string;
  triggering_destination: string;
  triggering_amount: number;
  risk_level: string;
  risk_score: number;
  suspicious_patterns: number;
  connected_accounts_count: number;
}

export interface CaseDetail {
  case_id: string;
  created_at: string;
  decision: string | null;
  decision_recorded_at: string | null;
  summary: {
    triggering_sender: string;
    triggering_destination: string;
    triggering_amount: number;
    triggering_type: string;
    triggering_step: number;
    risk_score: number;
    risk_level: string;
    connected_accounts: string[];
    suspicious_patterns: number;
  };
  triggering_transaction: any[];
  associated_activity: any[];
  connected_accounts: string[];
  suspicious_sequences: any[];
  evidence: any[];
  timeline: any[];
  evidence_classification: any;
}
