import React, { useState, useEffect, useRef } from 'react';
import {
  NetworkGraphData,
  CircularTransfersData,
  MultiIntermediaryData,
  MuleAccountsData,
  AccountExplorationData
} from '../types';
import {
  fetchAccountRelationships,
  fetchCircularTransfers,
  fetchMultiIntermediary,
  fetchMuleAccounts,
  fetchAccountExploration
} from '../api/client';
import {
  GitFork,
  Repeat,
  Route,
  ShieldAlert,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
  ArrowRight,
  Info,
  DollarSign,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  AlertCircle
} from 'lucide-react';

interface Tab2NetworkProps {
  initialAccountId?: string;
  onSelectAccountForInvestigation?: (accId: string) => void;
}

type NetworkViewMode = 'relationships' | 'horizontal_flow' | 'circular' | 'multi_hop' | 'mule_detection' | 'explore';

export const Tab2Network: React.FC<Tab2NetworkProps> = ({
  initialAccountId = 'C9000013',
  onSelectAccountForInvestigation,
}) => {
  const [activeView, setActiveView] = useState<NetworkViewMode>('relationships');
  const [accountId, setAccountId] = useState<string>(initialAccountId);
  const [targetAccountId, setTargetAccountId] = useState<string>('C9000013');

  // Loading & Data States
  const [relData, setRelData] = useState<NetworkGraphData | null>(null);
  const [circularData, setCircularData] = useState<CircularTransfersData | null>(null);
  const [multiHopData, setMultiHopData] = useState<MultiIntermediaryData | null>(null);
  const [muleData, setMuleData] = useState<MuleAccountsData | null>(null);
  const [exploreData, setExploreData] = useState<AccountExplorationData | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);

  // Graph interactive states (zoom, pan, selected node)
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // Mule detection filters
  const [muleMinAmount, setMuleMinAmount] = useState<number>(100000);
  const [muleWindow, setMuleWindow] = useState<number>(1);

  // Keep completed network results when moving between investigation views.
  const hasCurrentViewResult = () => {
    const account = accountId.trim();
    if (activeView === 'relationships' || activeView === 'horizontal_flow') return relData?.account_id === account;
    if (activeView === 'circular') return circularData?.account_id === account;
    if (activeView === 'multi_hop') return multiHopData?.start_account === account && multiHopData?.target_account === targetAccountId.trim();
    if (activeView === 'mule_detection') return muleData?.minimum_incoming_amount === muleMinAmount && muleData?.time_window_steps === muleWindow;
    return exploreData?.account_id === account;
  };

  // Initial load for a view or a new set of search inputs; revisiting the same
  // view reuses its completed result instead of repeating a large CSV scan.
  useEffect(() => {
    if (hasCurrentViewResult()) {
      requestSequence.current += 1;
      setLoading(false);
      setError(null);
      return;
    }
    loadActiveView();
  }, [activeView]);

  const loadActiveView = async (accountOverride?: string) => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      if (activeView === 'relationships' || activeView === 'horizontal_flow') {
        const res = await fetchAccountRelationships(accountOverride || accountId.trim());
        setRelData(res);
      } else if (activeView === 'circular') {
        const res = await fetchCircularTransfers(accountOverride || accountId.trim());
        setCircularData(res);
      } else if (activeView === 'multi_hop') {
        const res = await fetchMultiIntermediary(accountOverride || accountId.trim(), targetAccountId.trim());
        setMultiHopData(res);
      } else if (activeView === 'mule_detection') {
        const res = await fetchMuleAccounts(muleMinAmount, muleWindow);
        setMuleData(res);
      } else if (activeView === 'explore') {
        const res = await fetchAccountExploration(accountOverride || accountId.trim());
        setExploreData(res);
      }
    } catch (err: any) {
      if (requestId === requestSequence.current) {
        setError(err.message || 'Failed to query network backend');
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadActiveView();
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* View Mode Tabs */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {[
            { id: 'relationships', label: 'A. Relationship Graph', icon: <GitFork className="w-4 h-4" /> },
            { id: 'horizontal_flow', label: 'B. Horizontal Flowchart', icon: <ArrowRight className="w-4 h-4" /> },
            { id: 'circular', label: 'C. Circular Transfer Rings', icon: <Repeat className="w-4 h-4" /> },
            { id: 'multi_hop', label: 'D. Multi-Intermediary Tracking', icon: <Route className="w-4 h-4" /> },
            { id: 'mule_detection', label: 'E. Potential Mule Accounts', icon: <ShieldAlert className="w-4 h-4" /> },
            { id: 'explore', label: 'F. Account Explorer', icon: <Search className="w-4 h-4" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id as NetworkViewMode)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all cursor-pointer ${
                activeView === tab.id
                  ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="text-[11px] font-mono text-slate-500 bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
          Source: Fraud.csv (No Label Leakage)
        </div>
      </div>

      {/* Account Input Query Bar (for views that require account ID) */}
      {activeView !== 'mule_detection' && (
        <form onSubmit={handleSearchSubmit} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {activeView === 'multi_hop' ? 'Starting Account ID' : 'Account Identifier'}
            </label>
            <input
              type="text"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              placeholder="e.g. C9000013 or C1000009"
              className="w-full text-xs font-mono rounded-lg border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              required
            />
          </div>

          {activeView === 'multi_hop' && (
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Target Account ID
              </label>
              <input
                type="text"
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
                placeholder="e.g. C1000009"
                className="w-full text-xs font-mono rounded-lg border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>
          )}

          <div className="self-end">
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>Execute Topology Analysis</span>
            </button>
          </div>
        </form>
      )}

      {/* Mule Detection Threshold Controls */}
      {activeView === 'mule_detection' && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Minimum Incoming Sum ($)
              </label>
              <input
                type="number"
                value={muleMinAmount}
                onChange={(e) => setMuleMinAmount(parseFloat(e.target.value) || 0)}
                className="w-40 text-xs font-mono rounded-lg border border-slate-200 p-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Time Window (Simulation Steps)
              </label>
              <input
                type="number"
                value={muleWindow}
                onChange={(e) => setMuleWindow(parseInt(e.target.value) || 1)}
                className="w-28 text-xs font-mono rounded-lg border border-slate-200 p-1.5"
              />
            </div>
          </div>

          <button
            onClick={() => loadActiveView()}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Run Mule Detection Scan</span>
          </button>
        </div>
      )}

      {/* Error Notice */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800" role="status" aria-live="polite">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
          <span className="font-semibold">
            {activeView === 'mule_detection' ? 'Scanning transaction patterns for potential mule accounts…' : 'Analyzing network activity…'}
          </span>
          <span className="hidden sm:inline text-blue-600">This can take a little while on the first scan.</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE A: INTERACTIVE ACCOUNT RELATIONSHIP GRAPH */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'relationships' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Interactive Relationship Graph // Account {accountId}
              </h3>
              <p className="text-[11px] text-slate-500">
                Shows all connected counterparties and directional transfer vectors returned by <code className="font-mono">account_relationship_mapping()</code>.
              </p>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono text-slate-500 min-w-[45px] text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(2.0, z + 0.2))}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoomLevel(1)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Reset Zoom"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Graph Viewport */}
          <div className="relative border border-slate-200 rounded-xl bg-gradient-to-br from-slate-50 via-white to-blue-50/70 min-h-[480px] flex items-center justify-center overflow-hidden">
            {loading && !relData && (
              <div className="flex flex-col items-center justify-center p-8 text-xs text-slate-500">
                <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mb-2" />
                <span>Mapping connected accounts…</span>
              </div>
            )}
            {!loading && (!relData || relData.nodes.length === 0) && (
              <div className="p-8 text-center text-xs text-slate-400">
                No outgoing transfer relationships found for {accountId}. Try another account ID like C1000009.
              </div>
            )}
            {relData && relData.nodes.length > 0 && (
              <div className="w-full p-4 sm:p-7 transition-transform duration-200" style={{ transform: `scale(${zoomLevel})` }}>
                <svg className="w-full h-[430px]" viewBox="0 0 800 500" role="img" aria-label={`Account relationship graph for ${accountId}`}>
                  <defs>
                    <pattern id="network-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                      <circle cx="1" cy="1" r="1" fill="#cbd5e1" opacity="0.45" />
                    </pattern>
                    <linearGradient id="network-edge" x1="0" x2="1">
                      <stop offset="0%" stopColor="#60a5fa" />
                      <stop offset="100%" stopColor="#a78bfa" />
                    </linearGradient>
                    <filter id="network-shadow" x="-40%" y="-40%" width="180%" height="180%">
                      <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
                    </filter>
                    <marker id="network-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#818cf8" />
                    </marker>
                  </defs>
                  <rect width="800" height="500" fill="url(#network-grid)" />
                  <circle cx="400" cy="250" r="112" fill="#eff6ff" opacity="0.8" />
                  <circle cx="400" cy="250" r="158" fill="none" stroke="#dbeafe" strokeDasharray="3 8" />
                  {(() => {
                    const visibleEdges = relData.edges.slice(0, 12);
                    const nodeIds = Array.from(new Set([accountId, ...visibleEdges.flatMap((edge) => [edge.source, edge.target])])).slice(0, 13);
                    const center = { x: 400, y: 250 };
                    const points = new Map<string, { x: number; y: number }>([[accountId, center]]);
                    nodeIds.filter((id) => id !== accountId).forEach((id, idx, others) => {
                      const rowCount = Math.ceil(others.length / 2);
                      const row = Math.floor(idx / 2);
                      const rowSpacing = Math.min(66, 320 / Math.max(rowCount, 1));
                      const y = center.y + (row - (rowCount - 1) / 2) * rowSpacing;
                      points.set(id, { x: idx % 2 === 0 ? 105 : 695, y });
                    });
                    const drawnEdges = visibleEdges.filter((edge) => points.has(edge.source) && points.has(edge.target));
                    return <>
                      {drawnEdges.map((edge) => {
                        const from = points.get(edge.source)!;
                        const to = points.get(edge.target)!;
                        const midX = (from.x + to.x) / 2;
                        const midY = (from.y + to.y) / 2;
                        const curve = edge.source === accountId ? -18 : 18;
                        const amountLabel = `$${edge.amount >= 1000 ? `${(edge.amount / 1000).toFixed(1)}k` : edge.amount.toFixed(0)}`;
                        return <g key={edge.id}>
                          <path d={`M ${from.x} ${from.y} Q ${midX} ${midY + curve} ${to.x} ${to.y}`} fill="none" stroke="#bfdbfe" strokeWidth="11" opacity="0.6" />
                          <path d={`M ${from.x} ${from.y} Q ${midX} ${midY + curve} ${to.x} ${to.y}`} fill="none" stroke="url(#network-edge)" strokeWidth={Math.max(4, Math.min(8, 3 + Math.log10(Math.max(edge.amount, 1)) / 2))} opacity="1" markerEnd="url(#network-arrow)" />
                          <g transform={`translate(${midX - 54}, ${midY + curve - 16})`}>
                            <rect width="108" height="32" rx="16" fill="white" stroke="#bfdbfe" strokeWidth="2" />
                            <text x="54" y="21" textAnchor="middle" fontSize="19" fontWeight="700" fill="#1d4ed8" fontFamily="ui-monospace, SFMono-Regular, monospace">{amountLabel}</text>
                          </g>
                          <title>{`${edge.source} → ${edge.target} · $${edge.amount.toLocaleString()} · Step ${edge.step}`}</title>
                        </g>;
                      })}
                      {Array.from(points.entries()).map(([id, point]) => {
                        const isRoot = id === accountId;
                        const isSelected = selectedNode === id;
                        return <g key={id} className="cursor-pointer" onClick={() => setSelectedNode(id)} filter="url(#network-shadow)">
                          {isRoot && <circle cx={point.x} cy={point.y} r="83" fill="#dbeafe" opacity="0.85" />}
                          <circle cx={point.x} cy={point.y} r={isRoot ? 70 : 60} fill={isRoot ? '#111827' : isSelected ? '#4f46e5' : '#ffffff'} stroke={isRoot ? '#38bdf8' : isSelected ? '#4338ca' : '#3b82f6'} strokeWidth={isRoot ? 5 : 3.5} />
                          <text x={point.x} y={point.y + 6} textAnchor="middle" fontSize={isRoot ? 17 : 15} fontWeight="700" fill={isRoot || isSelected ? '#ffffff' : '#1e293b'} fontFamily="ui-monospace, SFMono-Regular, monospace" textLength={Math.min(id.length * (isRoot ? 10.2 : 9), isRoot ? 126 : 106)} lengthAdjust="spacingAndGlyphs">{id}</text>
                          <title>{id}{isRoot ? ' · Investigated account' : ' · Select to inspect'}</title>
                        </g>;
                      })}
                    </>;
                  })()}
                </svg>
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[10px] text-slate-500">
                  <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-900 ring-2 ring-sky-300" /> Investigated account</span>
                  <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-2 border-blue-400 bg-white" /> Connected account</span>
                  <span>Arrows show transfer direction · Select a node to inspect it</span>
                </div>
              </div>
            )}
          </div>

          {/* Node Details Inspector */}
          {relData && (
            <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span>Network Size: </span>
                <strong className="text-slate-900 font-mono">{relData.total_accounts} accounts</strong>,{' '}
                <strong className="text-slate-900 font-mono">{relData.total_transfers} transfers</strong> mapped.
                {selectedNode && (
                  <span className="ml-3 font-semibold text-blue-700">
                    Selected Node: <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200">{selectedNode}</code>
                  </span>
                )}
              </div>
              {selectedNode && (
                <button
                  onClick={() => {
                    setAccountId(selectedNode);
                    loadActiveView(selectedNode);
                  }}
                  className="px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-400 text-blue-700 rounded text-xs font-semibold cursor-pointer"
                >
                  Set as Root Account
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE B: HORIZONTAL FLOWCHART-STYLE VISUALISATION */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'horizontal_flow' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Horizontal Transfer Flowchart // {accountId}
            </h3>
            <p className="text-[11px] text-slate-500">
              Displays directional money movement horizontally: <code className="font-mono font-semibold">Source Account → Intermediate Account → Destination Account</code>
            </p>
          </div>

          {!relData || relData.edges.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No transfer edges recorded for account {accountId}.
            </div>
          ) : (
            <div className="space-y-4 overflow-x-auto py-4">
              {relData.edges.slice(0, 8).map((edge, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-4 min-w-[720px] p-4 rounded-xl border border-slate-200 bg-slate-50/60"
                >
                  {/* Source Card */}
                  <div className="w-52 p-3 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Source Account</span>
                    <div className="font-mono font-bold text-slate-900 text-xs mt-0.5 truncate">{edge.source}</div>
                    <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded mt-1 inline-block">
                      Root Sender
                    </span>
                  </div>

                  {/* Horizontal Connector Arrow */}
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-100/80 px-2.5 py-0.5 rounded-full mb-1">
                      ${edge.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    <div className="w-full flex items-center">
                      <div className="h-0.5 bg-blue-400 flex-1"></div>
                      <ChevronRight className="w-5 h-5 text-blue-600 -ml-2" />
                    </div>
                    <span className="text-[9px] text-slate-400 mt-1">Simulation Step {edge.step}</span>
                  </div>

                  {/* Destination Card */}
                  <div className="w-52 p-3 rounded-lg bg-white border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Destination Account</span>
                    <div className="font-mono font-bold text-slate-900 text-xs mt-0.5 truncate">{edge.target}</div>
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-1 inline-block">
                      Recipient Node
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE C: CIRCULAR FUND-TRANSFER RING DETECTION */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'circular' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Circular Fund-Transfer Detection // {accountId}
            </h3>
            <p className="text-[11px] text-slate-500">
              Identifies circular flow patterns where funds return to an earlier counterparty (<code className="font-mono">Account A → Account B → Account C → Account A</code>).
            </p>
          </div>

          {!circularData || circularData.cycles.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-100">
              No circular fund transfer cycles found starting from {accountId}.
            </div>
          ) : (
            <div className="space-y-6">
              {circularData.cycles.map((cyc) => (
                <div key={cyc.cycle_number} className="p-5 rounded-xl border border-amber-200 bg-amber-50/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-800">
                        CYCLE #{cyc.cycle_number}
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-800">
                        {cyc.cycle_path}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-amber-800">
                      {cyc.accounts.length - 1} Accounts Involved
                    </span>
                  </div>

                  {/* Circular Node Loop Diagram */}
                  <div className="flex flex-wrap items-center justify-center gap-2 py-4">
                    {cyc.accounts.map((acc, aIdx) => (
                      <React.Fragment key={aIdx}>
                        <div className="flex flex-col items-center">
                          <div className="w-16 h-16 rounded-full border-2 border-amber-400 bg-white shadow-xs flex items-center justify-center font-mono font-bold text-[10px] text-slate-800 text-center p-1">
                            {acc.length > 8 ? acc.slice(0, 7) + '..' : acc}
                          </div>
                          <span className="text-[9px] text-slate-400 mt-1 font-mono">Hop {aIdx + 1}</span>
                        </div>
                        {aIdx < cyc.accounts.length - 1 && (
                          <div className="flex flex-col items-center px-1">
                            <span className="text-[9px] text-amber-700 font-bold mb-0.5">Transfer</span>
                            <ChevronRight className="w-5 h-5 text-amber-500" />
                          </div>
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Cycle Transactions Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-semibold">
                        <tr>
                          <th className="py-2 px-3">Step</th>
                          <th className="py-2 px-3">Sender</th>
                          <th className="py-2 px-3">Destination</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {cyc.transactions.map((tx, tIdx) => (
                          <tr key={tIdx} className="hover:bg-slate-50">
                            <td className="py-2 px-3">{tx.step}</td>
                            <td className="py-2 px-3 font-semibold text-slate-800">{tx.nameorig}</td>
                            <td className="py-2 px-3 font-semibold text-slate-800">{tx.namedest}</td>
                            <td className="py-2 px-3 text-right text-amber-700 font-semibold">
                              ${tx.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE D: MULTI-INTERMEDIARY FUND TRACKING */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'multi_hop' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Multi-Intermediary Fund Tracking // {accountId} → {targetAccountId}
            </h3>
            <p className="text-[11px] text-slate-500">
              Traces indirect fund movement from source to target through intermediate layered accounts.
            </p>
          </div>

          {!multiHopData || multiHopData.hops === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-100">
              No multi-hop path found connecting {accountId} and {targetAccountId}.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-center justify-between">
                <span>Direct Path Discovered: <strong>{multiHopData.hops} transfer hop(s)</strong></span>
                <span className="font-mono font-semibold">{multiHopData.path_chain.join(' → ')}</span>
              </div>

              {/* Horizontal Chain Flow */}
              <div className="flex items-center gap-3 overflow-x-auto py-4">
                {multiHopData.path_chain.map((acc, idx) => (
                  <React.Fragment key={idx}>
                    <div className="p-3 rounded-xl border border-slate-200 bg-white shadow-2xs w-44 shrink-0 text-center">
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        {idx === 0 ? 'Start Account' : idx === multiHopData.path_chain.length - 1 ? 'Target Destination' : `Intermediary #${idx}`}
                      </span>
                      <p className="font-mono font-bold text-slate-900 text-xs mt-1 truncate">{acc}</p>
                    </div>

                    {idx < multiHopData.path_chain.length - 1 && (
                      <div className="flex flex-col items-center px-1 shrink-0">
                        <ChevronRight className="w-5 h-5 text-blue-600" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE E: POTENTIAL MULE ACCOUNT DETECTION */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'mule_detection' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Potential Mule-Account Indicators (High-Contrast View)
              </h3>
              <p className="text-[11px] text-slate-500">
                Accounts receiving multiple transfers (≥ ${muleMinAmount.toLocaleString()}) and immediately forwarding funds within {muleWindow} simulation step(s).
              </p>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-900 text-white">
              {muleData?.total_alerts || 0} Candidate Accounts
            </span>
          </div>

          {loading && !muleData ? (
            <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-blue-100 bg-gradient-to-b from-blue-50/70 to-white p-8 text-center">
              <div className="rounded-full bg-blue-100 p-3 text-blue-700"><RefreshCw className="h-5 w-5 animate-spin" /></div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Scanning the transaction network</p>
                <p className="mt-1 text-xs text-slate-500">The first scan groups activity across the full dataset. Your results will appear here when it completes.</p>
              </div>
            </div>
          ) : !muleData || muleData.alerts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No accounts matched the configured mule threshold. Try reducing the minimum incoming sum.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {muleData.alerts.slice(0, 15).map((mule, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border-2 border-slate-800 bg-slate-900 text-white shadow-md space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      FLAGGED CANDIDATE #{idx + 1}
                    </span>
                    <span className="text-[10px] font-mono bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                      Step {mule.incoming_step} → {mule.outgoing_step}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Account Number</span>
                    <span className="font-mono font-bold text-base text-cyan-400">{mule.account}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">INCOMING ({mule.incoming_count} tx):</span>
                      <span className="font-mono font-bold text-emerald-400">
                        ${mule.incoming_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">OUTGOING FORWARD:</span>
                      <span className="font-mono font-bold text-red-400">
                        ${mule.outgoing_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setAccountId(mule.account);
                      setActiveView('explore');
                    }}
                    className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all cursor-pointer"
                  >
                    Explore Account Transactions
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FEATURE F: ACCOUNT-WISE TRANSACTION EXPLORATION */}
      {/* ------------------------------------------------------------- */}
      {activeView === 'explore' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Account-Wise Exploration // {accountId}
            </h3>
            <p className="text-[11px] text-slate-500">
              Complete transactional history and connected counterparties from <code className="font-mono">Fraud.csv</code>.
            </p>
          </div>

          {!exploreData ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Enter an Account ID and click Execute Topology Analysis.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Totals Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase">Incoming Amount</span>
                  <div className="text-sm font-bold text-emerald-900 font-mono mt-0.5">
                    ${exploreData.total_incoming_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-emerald-600">{exploreData.incoming_count} transactions</span>
                </div>

                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                  <span className="text-[10px] font-bold text-blue-700 uppercase">Outgoing Amount</span>
                  <div className="text-sm font-bold text-blue-900 font-mono mt-0.5">
                    ${exploreData.total_outgoing_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-blue-600">{exploreData.outgoing_count} transactions</span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 uppercase">Connected Accounts</span>
                  <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                    {exploreData.connected_accounts_count}
                  </div>
                  <span className="text-[10px] text-slate-400">Counterparties</span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 uppercase">Investigate</span>
                  <button
                    onClick={() => onSelectAccountForInvestigation && onSelectAccountForInvestigation(accountId)}
                    className="w-full mt-1 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    Send to Tab 3
                  </button>
                </div>
              </div>

              {/* Transactions Tables: Incoming & Outgoing */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Incoming Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="p-2.5 bg-slate-50 font-bold text-xs text-slate-700 border-b border-slate-200">
                    Incoming Transfers ({exploreData.incoming_transactions.length})
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase sticky top-0">
                        <tr>
                          <th className="py-1.5 px-2">Step</th>
                          <th className="py-1.5 px-2">From</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {exploreData.incoming_transactions.map((tx, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-1.5 px-2">{tx.step}</td>
                            <td className="py-1.5 px-2 font-semibold text-slate-700">{tx.nameorig}</td>
                            <td className="py-1.5 px-2 text-right text-emerald-700 font-semibold">
                              ${tx.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Outgoing Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="p-2.5 bg-slate-50 font-bold text-xs text-slate-700 border-b border-slate-200">
                    Outgoing Transfers ({exploreData.outgoing_transactions.length})
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase sticky top-0">
                        <tr>
                          <th className="py-1.5 px-2">Step</th>
                          <th className="py-1.5 px-2">To</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {exploreData.outgoing_transactions.map((tx, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-1.5 px-2">{tx.step}</td>
                            <td className="py-1.5 px-2 font-semibold text-slate-700">{tx.namedest}</td>
                            <td className="py-1.5 px-2 text-right text-red-700 font-semibold">
                              ${tx.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
