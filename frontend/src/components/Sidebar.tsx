import React from 'react';
import { FinGuardLogo } from './FinGuardLogo';
import {
  LayoutDashboard,
  ShieldAlert,
  GitFork,
  FileSearch,
  FolderArchive,
  Home,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Layers
} from 'lucide-react';

export type TabId = 'overview' | 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5';

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onReturnToLanding: () => void;
  casesCount?: number;
  hasActiveInvestigation?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onReturnToLanding,
  casesCount = 0,
  hasActiveInvestigation = false,
}) => {
  const navItems: Array<{
    id: TabId;
    label: string;
    sublabel: string;
    icon: React.ReactNode;
    badge?: string | number;
    badgeColor?: string;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      sublabel: 'Central Intelligence Hub',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'tab1',
      label: 'Transaction Monitoring',
      sublabel: 'Dual-ML & Profile Rules',
      icon: <ShieldAlert className="w-5 h-5" />,
    },
    {
      id: 'tab2',
      label: 'Network Investigation',
      sublabel: 'Global Graph Topology',
      icon: <GitFork className="w-5 h-5" />,
    },
    {
      id: 'tab3',
      label: 'Evidence Analysis',
      sublabel: 'Sequences & Timeline',
      icon: <FileSearch className="w-5 h-5" />,
      badge: hasActiveInvestigation ? 'Active' : undefined,
      badgeColor: 'bg-blue-100 text-blue-700 border-blue-200',
    },
    {
      id: 'tab4',
      label: 'Case Management',
      sublabel: 'Audit Dossiers & PDF',
      icon: <FolderArchive className="w-5 h-5" />,
      badge: casesCount > 0 ? casesCount : undefined,
      badgeColor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    },
    {
      id: 'tab5',
      label: 'Batch Screening',
      sublabel: 'Bulk Upload & Reports',
      icon: <Layers className="w-5 h-5" />,
    },
  ];

  return (
    <aside className="w-68 shrink-0 bg-white border-r border-slate-200 flex flex-col h-screen select-none sticky top-0">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-200">
        <FinGuardLogo size="sm" />
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Navigation Workspace
        </div>

        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={isActive ? 'text-blue-600' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <div className="truncate">
                  <div className="text-xs truncate">{item.label}</div>
                  <div className="text-[10px] text-slate-400 truncate font-normal">
                    {item.sublabel}
                  </div>
                </div>
              </div>

              {item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ml-2 shrink-0 ${
                    item.badgeColor || 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* System Status & Landing Link */}
      <div className="p-3 border-t border-slate-200 space-y-2 bg-slate-50/70">
        <div className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-semibold text-slate-700 text-[11px]">Backend Connected</span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">8000</span>
        </div>

        <button
          onClick={onReturnToLanding}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition-all cursor-pointer"
        >
          <Home className="w-4 h-4 text-slate-400" />
          <span>FinGuard Landing Page</span>
        </button>
      </div>
    </aside>
  );
};
