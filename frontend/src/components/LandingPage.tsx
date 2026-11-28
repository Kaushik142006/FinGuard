import React from 'react';
import { FinGuardLogo } from './FinGuardLogo';
import {
  ShieldAlert,
  GitFork,
  FileSearch,
  FolderArchive,
  ArrowRight,
  ShieldCheck,
  Cpu,
  TrendingUp,
  Sparkles,
  Layers,
  Lock,
  ChevronRight,
  Activity
} from 'lucide-react';

interface LandingPageProps {
  onEnterWorkspace: () => void;
  systemStatus?: string;
  casesCount?: number;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterWorkspace,
  systemStatus = 'online',
  casesCount = 1,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* 1. TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <FinGuardLogo size="md" />

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#capabilities" className="hover:text-blue-600 transition-colors">Core Capabilities</a>
            <a href="#architecture" className="hover:text-blue-600 transition-colors">Detection Architecture</a>
            <a href="#governance" className="hover:text-blue-600 transition-colors">Governance & AML</a>
            <div className="flex items-center gap-2 pl-4 border-l border-slate-200 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="font-semibold text-slate-700">System Ready</span>
            </div>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={onEnterWorkspace}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm hover:shadow transition-all duration-150 cursor-pointer"
            >
              <span>Open Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-16 lg:pb-28 bg-gradient-to-b from-white via-slate-50 to-slate-100 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-6">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Agentic Financial Risk & Investigation System</span>
            </div>

            {/* Primary Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Investigate Financial Crime with{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600">
                Connected Intelligence
              </span>
            </h1>

            {/* Concise Tagline */}
            <p className="mt-6 text-lg sm:text-xl text-slate-600 leading-relaxed font-normal">
              FinGuard unifies dual-ML predictive risk assessment, global financial graph exploration,
              behavioral sequence detection, and audit-ready case management into one continuous investigation workspace.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={onEnterWorkspace}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl text-base font-semibold text-white bg-slate-900 hover:bg-slate-800 shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
              >
                <span>Enter FinGuard Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#preview"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm transition-all duration-150"
              >
                <span>View System Topology</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </a>
            </div>

            {/* Trust Indicators */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 font-medium">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>BFSI & AML Compliant</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-slate-400" />
                <span>Supervised & Unsupervised Consensus</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
                <span>Human-in-the-Loop Governance</span>
              </div>
            </div>
          </div>

          {/* 3. PRODUCT PREVIEW & NETWORK TOPOLOGY ILLUSTRATION */}
          <div id="preview" className="mt-14 max-w-5xl mx-auto">
            <div className="relative rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden p-6 sm:p-8">
              {/* Header Bar of Preview */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                  <span className="text-xs font-semibold text-slate-500 ml-2 tracking-wide font-mono">
                    LIVE INVESTIGATION SESSION // TX-REF-9021
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                    CRITICAL RISK (92.4/100)
                  </span>
                  <span className="px-2.5 py-1 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Rapid Fund Forwarding Detected
                  </span>
                </div>
              </div>

              {/* Visual Multi-Hop Money Movement Path */}
              <div className="py-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4 text-center">
                  Directional Money Movement & Topology Breakdown
                </p>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                  {/* Origin */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-left">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Origin Account</span>
                    <p className="font-mono font-bold text-slate-800 text-sm mt-0.5">C1000009</p>
                    <p className="text-xs text-slate-500 mt-1">Old Bal: $10,727.48</p>
                    <div className="mt-2 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded inline-block">
                      Known Sender
                    </div>
                  </div>

                  {/* Forward Arrow 1 */}
                  <div className="flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-mono font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded mb-1">
                      $3,380.97
                    </span>
                    <div className="w-full flex items-center">
                      <div className="h-0.5 bg-blue-400 flex-1"></div>
                      <ChevronRight className="w-4 h-4 text-blue-600 -ml-1.5" />
                    </div>
                    <span className="text-[9px] text-slate-400 mt-1">CASH_IN (Step 1)</span>
                  </div>

                  {/* Intermediary / Destination */}
                  <div className="p-4 rounded-xl border-2 border-red-300 bg-red-50/40 text-left relative">
                    <span className="text-[10px] font-bold uppercase text-red-600">Flagged Destination</span>
                    <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">C9000013</p>
                    <p className="text-xs text-slate-600 mt-1">Received & Split in Step 1</p>
                    <div className="mt-2 text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded inline-block">
                      Potential Mule Node
                    </div>
                  </div>

                  {/* Circular Hop Return */}
                  <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 text-left">
                    <span className="text-[10px] font-bold uppercase text-amber-700">Circular Layer</span>
                    <p className="font-mono font-bold text-slate-800 text-sm mt-0.5">C9000013 → C1000009</p>
                    <p className="text-xs text-slate-500 mt-1">Re-funnels to origin</p>
                    <div className="mt-2 text-[10px] font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded inline-block">
                      Ring Cycle Detected
                    </div>
                  </div>
                </div>

                {/* Detector Breakdown Row */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-6 border-t border-slate-100 text-left">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Random Forest (ML1)</span>
                      <span className="text-xs font-bold text-slate-900">89.4%</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className="bg-red-500 h-full rounded-full" style={{ width: '89.4%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1.5">Supervised fraud probability</p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Isolation Forest (ML2)</span>
                      <span className="text-xs font-bold text-slate-900">94.1%</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className="bg-red-500 h-full rounded-full" style={{ width: '94.1%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1.5">Outlier deviation from user history</p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Rule Engine</span>
                      <span className="text-xs font-bold text-amber-600">2 Rules</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className="bg-amber-500 h-full rounded-full" style={{ width: '60%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1.5">New Destination & High Utilization</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FOUR MAIN CAPABILITIES SECTION */}
      <section id="capabilities" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-2">Integrated Modules</h2>
            <h3 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
              Four Interlocking Investigation Pillars
            </h3>
            <p className="mt-3 text-base text-slate-600">
              Each module performs dedicated intelligence functions while sharing complete state across the investigation pipeline.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Capability 1 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 hover:shadow-md hover:border-blue-300 transition-all">
              <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-5">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">1. Transaction Monitoring</h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Combines active Excel user history with dual-ML consensus (Random Forest + dynamically retrained Isolation Forest) and deterministic rule heuristics.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 border-t border-slate-200 pt-3">
                <li>• Atomic user history file replacement</li>
                <li>• Calibrated anomaly risk scoring</li>
                <li>• Explainable AI Defender assistant</li>
              </ul>
            </div>

            {/* Capability 2 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 hover:shadow-md hover:border-blue-300 transition-all">
              <div className="w-12 h-12 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-5">
                <GitFork className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">2. Network Investigation</h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Deep exploration across the global financial transaction network using 5 dedicated topological algorithms.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 border-t border-slate-200 pt-3">
                <li>• Horizontal account-to-account flows</li>
                <li>• Circular fund-transfer ring detection</li>
                <li>• Multi-hop intermediary tracing</li>
                <li>• Potential mule-account detection</li>
              </ul>
            </div>

            {/* Capability 3 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 hover:shadow-md hover:border-blue-300 transition-all">
              <div className="w-12 h-12 rounded-lg bg-cyan-100 text-cyan-800 flex items-center justify-center mb-5">
                <FileSearch className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">3. Evidence & Sequences</h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Automatically assembles triggering transactions, associated counterparty activity, and suspicious patterns into a structured evidence dossier.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 border-t border-slate-200 pt-3">
                <li>• Rapid fund forwarding & splitting detection</li>
                <li>• Chronological step timeline</li>
                <li>• 3-tier evidence classification</li>
              </ul>
            </div>

            {/* Capability 4 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 hover:shadow-md hover:border-blue-300 transition-all">
              <div className="w-12 h-12 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center mb-5">
                <FolderArchive className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">4. Case Management & PDF</h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Centralized persistent case archive with auto-generated Case IDs, analyst decision recording, and institutional ReportLab PDF generation.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 border-t border-slate-200 pt-3">
                <li>• Persistent JSON case storage</li>
                <li>• Decision tracking (Suspicious / Legitimate)</li>
                <li>• One-click audit-ready PDF export</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. GOVERNANCE & ARCHITECTURE SECTION */}
      <section id="governance" className="py-16 bg-slate-100 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Compliance & Regulatory Standard</span>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">Human-in-the-Loop Financial Intelligence</h3>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                FinGuard operates strictly as an advanced decision-support platform. High risk scores and network pattern alerts warrant investigation but do not represent definitive accusations. All enforcement decisions remain under the verified authority of compliance officers.
              </p>
            </div>
            <button
              onClick={onEnterWorkspace}
              className="shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow transition-all cursor-pointer"
            >
              <span>Launch FinGuard Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. FOOTER */}
      <footer className="mt-auto bg-slate-900 text-slate-400 py-12 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-slate-800">
            <FinGuardLogo size="sm" light={true} />
            <div className="flex items-center gap-6">
              <span>Status: <strong className="text-emerald-400 font-mono">OPERATIONAL</strong></span>
              <span>Active Cases: <strong className="text-white font-mono">{casesCount}</strong></span>
              <span>Python Backend: <strong className="text-white font-mono">v3.12 (FastAPI)</strong></span>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500">
            <p>© 2026 FinGuard Intelligence Systems. Confidential and proprietary for compliance investigations.</p>
            <p>Designed for AML Analysts, Forensic Accountants & Fraud Prevention Units.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
