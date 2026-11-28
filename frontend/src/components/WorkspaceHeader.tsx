import React from 'react';
import { TabId } from './Sidebar';
import { Shield, User, Clock, AlertTriangle } from 'lucide-react';

interface HeaderProps {
  activeTab: TabId;
  activeUser?: string;
  onQuickInvestigate?: () => void;
  hasActiveTx?: boolean;
}

export const WorkspaceHeader: React.FC<HeaderProps> = ({
  activeTab,
  activeUser = 'USER_1001',
}) => {
  const meta: Record<TabId, { title: string; desc: string; step: string }> = {
    overview: {
      title: 'Unified Investigation Overview',
      desc: 'Central intelligence dashboard aggregating historical volume, flagged anomalies, and stored cases.',
      step: 'Hub',
    },
    tab1: {
      title: 'Tab 1 — Transaction Monitoring & Risk Assessment',
      desc: 'Active user transaction history upload and multi-model fraud risk evaluation.',
      step: 'Step 1',
    },
    tab2: {
      title: 'Tab 2 — Global Financial Network Investigation',
      desc: 'Topological exploration across 6.3M simulated transactions (Fraud.csv) without label leakage.',
      step: 'Step 2',
    },
    tab3: {
      title: 'Tab 3 — Investigation & Evidence Analysis',
      desc: 'Automated deep-dive context assembly, suspicious sequences, chronological timeline, and evidence classification.',
      step: 'Step 3',
    },
    tab4: {
      title: 'Tab 4 — Case Management & Audit Dossiers',
      desc: 'Persistent case records, investigator determinations (Suspicious/Legitimate), and PDF export.',
      step: 'Step 4',
    },
    tab5: {
      title: 'Tab 5 — Batch Transaction Screening',
      desc: 'Upload an Excel or CSV file, screen every transaction through Random Forest + Rule Engine, and download Excel & PDF reports.',
      step: 'Step 5',
    },
  };

  const current = meta[activeTab];

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sticky top-0 z-40">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 mb-0.5">
          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200">{current.step}</span>
          <span className="text-slate-400">/</span>
          <span className="text-slate-500 font-medium">FinGuard Workspace</span>
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{current.title}</h1>
        <p className="text-xs text-slate-500 mt-0.5">{current.desc}</p>
      </div>

      <div className="flex items-center gap-3">
        {/* Active User Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <User className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-slate-500">Active Profile:</span>
          <span className="font-mono font-bold text-slate-800">{activeUser}</span>
        </div>

        {/* Governance Indicator */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
          <Shield className="w-3.5 h-3.5 text-emerald-600" />
          <span>Human Review Active</span>
        </div>
      </div>
    </header>
  );
};
