/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ProjectProvider } from './context/ProjectContext';
import { useProject } from './hooks/useProject';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { DashboardPage } from './pages/DashboardPage';
import { GanttPage } from './pages/GanttPage';
import { BordereauPage } from './pages/BordereauPage';
import { AttachementsPage } from './pages/AttachementsPage';
import { JournalPage } from './pages/JournalPage';
import { EssaisPage } from './pages/EssaisPage';
import { NonConformitesPage } from './pages/NonConformitesPage';
import { ReunionsPage } from './pages/ReunionsPage';
import { RecolementPage } from './pages/RecolementPage';
import { RapportsPage } from './pages/RapportsPage';
import { MarchePage } from './pages/MarchePage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { activeTab } = useProject();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'gantt':
        return <GanttPage />;
      case 'bordereau':
        return <BordereauPage />;
      case 'attachements':
        return <AttachementsPage />;
      case 'journal':
        return <JournalPage />;
      case 'essais':
        return <EssaisPage />;
      case 'nc':
        return <NonConformitesPage />;
      case 'reunions':
        return <ReunionsPage />;
      case 'recolement':
        return <RecolementPage />;
      case 'rapports':
        return <RapportsPage />;
      case 'marche':
        return <MarchePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ProjectProvider>
      <AppShell />
    </ProjectProvider>
  );
}
