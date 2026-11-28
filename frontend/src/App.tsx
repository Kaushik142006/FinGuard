import React, { useState, useEffect } from 'react';
import { LandingPage } from './components/LandingPage';
import { Sidebar, TabId } from './components/Sidebar';
import { WorkspaceHeader } from './components/WorkspaceHeader';
import { OverviewTab } from './components/OverviewTab';
import { Tab1Monitoring } from './components/Tab1Monitoring';
import { Tab2Network } from './components/Tab2Network';
import { Tab3Investigation } from './components/Tab3Investigation';
import { Tab4CaseManagement } from './components/Tab4CaseManagement';
import { Tab5BatchScreening } from './components/Tab5BatchScreening';
import { TransactionPayload, AssessmentResponse } from './types';
import { fetchHealth } from './api/client';

export function App() {
  const [viewMode, setViewMode] = useState<'landing' | 'workspace'>('landing');
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(() => new Set(['overview']));

  const selectTab = (tab: TabId) => {
    setVisitedTabs((visited) => new Set(visited).add(tab));
    setActiveTab(tab);
  };

  // Shared investigation context
  const [activeTransaction, setActiveTransaction] = useState<TransactionPayload>({
    step: 1,
    type: '',
    amount: 0,
    nameorig: '',
    oldbalanceorg: 0,
    namedest: '',
    oldbalancedest: 0,
  });

  const [activeAssessment, setActiveAssessment] = useState<AssessmentResponse | null>(null);
  const [targetCaseId, setTargetCaseId] = useState<string | null>(null);
  const [casesCount, setCasesCount] = useState<number>(1);
  const [activeUser, setActiveUser] = useState<string>('');

  // Load system health on mount
  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setActiveUser(h.active_user || '');
        setCasesCount(h.cases_count || 1);
      })
      .catch((e) => console.log('Backend health poll:', e));
  }, []);

  // Handler: transition from Tab 1 to Tab 3
  const handleProceedToInvestigation = (tx: TransactionPayload, assessment: AssessmentResponse) => {
    setActiveTransaction(tx);
    setActiveAssessment(assessment);
    selectTab('tab3');
  };

  // Handler: transition from Tab 3 to Tab 4 after case creation
  const handleCaseCreated = (caseId: string) => {
    setTargetCaseId(caseId);
    setCasesCount((prev) => prev + 1);
    selectTab('tab4');
  };

  // Handler: jump to case from Overview
  const handleOpenCaseFromOverview = (caseId: string) => {
    setTargetCaseId(caseId);
    selectTab('tab4');
  };

  if (viewMode === 'landing') {
    return (
      <LandingPage
        onEnterWorkspace={() => setViewMode('workspace')}
        casesCount={casesCount}
      />
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-900">
      {/* Persistent Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={selectTab}
        onReturnToLanding={() => setViewMode('landing')}
        casesCount={casesCount}
        hasActiveInvestigation={Boolean(activeAssessment)}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Workspace Top Header */}
        <WorkspaceHeader
          activeTab={activeTab}
          activeUser={activeUser}
        />

        {/* Tab Content Panes */}
        <main className="flex-1 overflow-y-auto">
          {visitedTabs.has('overview') && <div className={activeTab === 'overview' ? '' : 'hidden'}>
            <OverviewTab
              onNavigateTab={selectTab}
              onOpenCase={handleOpenCaseFromOverview}
            />
          </div>}

          {visitedTabs.has('tab1') && <div className={activeTab === 'tab1' ? '' : 'hidden'}>
            <Tab1Monitoring
              initialTransaction={activeTransaction}
              initialAssessment={activeAssessment}
              activeUser={activeUser}
              onActiveUserChange={setActiveUser}
              onProceedToInvestigation={handleProceedToInvestigation}
            />
          </div>}

          {visitedTabs.has('tab2') && <div className={activeTab === 'tab2' ? '' : 'hidden'}>
            <Tab2Network
              initialAccountId={activeTransaction.namedest || 'C9000013'}
              onSelectAccountForInvestigation={(accId) => {
                setActiveTransaction((prev) => ({ ...prev, namedest: accId }));
                selectTab('tab3');
              }}
            />
          </div>}

          {visitedTabs.has('tab3') && <div className={activeTab === 'tab3' ? '' : 'hidden'}>
            <Tab3Investigation
              currentTransaction={activeTransaction}
              currentAssessment={activeAssessment}
              onCaseCreated={handleCaseCreated}
            />
          </div>}

          {visitedTabs.has('tab4') && <div className={activeTab === 'tab4' ? '' : 'hidden'}>
            <Tab4CaseManagement
              initialCaseId={targetCaseId}
            />
          </div>}

          {visitedTabs.has('tab5') && <div className={activeTab === 'tab5' ? '' : 'hidden'}>
            <Tab5BatchScreening />
          </div>}
        </main>
      </div>
    </div>
  );
}

export default App;
