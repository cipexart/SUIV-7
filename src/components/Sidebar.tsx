import React from 'react';
import {
  AlertOctagon,
  BarChart3,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GanttChartSquare,
  HardHat,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { NavTab } from '../types/vrd';
import { useI18n } from '../hooks/useI18n';
import { useProject } from '../hooks/useProject';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { t, isRTL } = useI18n();
  const { state, activeTab, setActiveTab } = useProject();

  const navSections: {
    key: string;
    title: string;
    items: { id: NavTab; label: string; tooltip?: string; Icon: React.FC<{ className?: string }> }[];
  }[] = [
    {
      key: 'suivi',
      title: t.navSections.suivi,
      items: [
        { id: 'dashboard', label: t.nav.dashboard, Icon: LayoutDashboard },
        { id: 'gantt', label: t.nav.gantt, Icon: GanttChartSquare },
        { id: 'bordereau', label: t.nav.bordereau, Icon: FileSpreadsheet },
        {
          id: 'attachements',
          label: t.nav.attachements,
          tooltip: t.nav.attachementsFull,
          Icon: ClipboardCheck,
        },
        { id: 'journal', label: t.nav.journal, Icon: BookOpen },
      ],
    },
    {
      key: 'controle',
      title: t.navSections.controle,
      items: [
        { id: 'essais', label: t.nav.essais, Icon: FlaskConical },
        { id: 'nc', label: t.nav.nc, Icon: AlertOctagon },
        { id: 'reunions', label: t.nav.reunions, Icon: Users },
      ],
    },
    {
      key: 'documents',
      title: t.navSections.documents,
      items: [
        { id: 'recolement', label: t.nav.recolement, Icon: FileCheck2 },
        { id: 'rapports', label: t.nav.rapports, Icon: BarChart3 },
        { id: 'marche', label: t.nav.marche, Icon: Briefcase },
      ],
    },
    {
      key: 'configuration',
      title: t.navSections.configuration,
      items: [{ id: 'settings', label: t.nav.settings, Icon: Settings }],
    },
  ];

  const handleSelect = (id: NavTab) => {
    setActiveTab(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white/90 dark:bg-slate-900/95 backdrop-blur-md border-e border-slate-200 dark:border-slate-800">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {state.settings.officeLogoDataUrl ? (
            <img
              src={state.settings.officeLogoDataUrl}
              alt={state.settings.officeName}
              className="h-9 w-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f2942] to-[#1e4b75] text-white shadow-sm">
              <HardHat className="h-5 w-5 text-orange-400" />
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                {state.settings.officeName}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 truncate font-mono-num">
                {state.settings.marcheNo}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <PanelLeftOpen className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
          ) : (
            <PanelLeftClose className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
          )}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Sectioned Navigation */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {navSections.map((section, idx) => (
          <div key={section.key} className="space-y-0.5">
            {!collapsed ? (
              <div className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {section.title}
              </div>
            ) : (
              idx > 0 && <div className="mx-2 my-1.5 border-t border-slate-200 dark:border-slate-800" />
            )}
            {section.items.map(({ id, label, tooltip, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => handleSelect(id)}
                  title={tooltip || (collapsed ? label : undefined)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#0f2942] text-white dark:bg-orange-600 dark:text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                  } ${collapsed ? 'justify-center px-2' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Compact Bottom Contract Reference */}
      {!collapsed && (
        <div className="px-3 py-2 shrink-0 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
            <FileText className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
            <span className="truncate">{state.settings.maitreOuvrage}</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
