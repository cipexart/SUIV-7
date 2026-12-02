import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Languages,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../hooks/useTheme';
import { useProject } from '../hooks/useProject';
import { getArticleStatus } from '../lib/calculations';
import { formatDateDMY } from '../lib/formatters';

import { GlobalSearch } from './GlobalSearch';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const { lang, toggleLang, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const { state, activeTab, situationDate, navigateToTarget } = useProject();
  const [notifOpen, setNotifOpen] = useState(false);

  const pageTitle =
    activeTab === 'attachements'
      ? t.nav.attachementsFull
      : (t.nav as Record<string, string>)[activeTab] || t.nav.dashboard;

  const delayThreshold = state.settings.delayThresholdPct ?? 10;

  // Compute real alerts from delayed articles & open non-conformities
  const alerts = useMemo(() => {
    const delayed = state.articles
      .filter((a) => getArticleStatus(a, situationDate, delayThreshold) === 'delayed')
      .slice(0, 5)
      .map((a) => ({
        id: `del-${a.id}`,
        title: `${a.prixNo} · ${lang === 'ar' ? a.designationAr : a.designationFr}`,
        meta: `${t.statuses.delayed} · ${formatDateDMY(a.plannedEnd)}`,
        tab: 'bordereau' as const,
        articleId: a.id,
        severity: 'high' as const,
      }));

    const openNCs = state.nonConformities
      .filter((n) => n.status !== 'levee')
      .map((n) => ({
        id: `nc-${n.id}`,
        title: `${n.code} · ${n.title}`,
        meta: `${n.location} · ${formatDateDMY(n.dueDate)}`,
        tab: 'nc' as const,
        articleId: undefined,
        severity: n.severity === 'critique' ? ('high' as const) : ('med' as const),
      }));

    return [...openNCs, ...delayed];
  }, [state.articles, state.nonConformities, situationDate, delayThreshold, lang, t]);

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile menu button + current section title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
            {pageTitle}
          </h1>
          <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-300 truncate font-mono-num">
            {state.settings.officeName} · {state.settings.marcheNo}
          </p>
        </div>
      </div>

      {/* Right: Global Search, Language Switch (AR | FR), Theme Toggle, Notifications */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <GlobalSearch />

        {/* Language Toggle AR | FR */}
        <button
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          title="FR / AR"
        >
          <Languages className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
          <span>{lang === 'fr' ? 'FR | العربية' : 'العربية | FR'}</span>
        </button>

        {/* Dark / Light Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((o) => !o)}
            className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
            aria-label={t.app.notifications}
          >
            <Bell className="h-4 w-4" />
            {alerts.length > 0 && (
              <span className="absolute -top-1.5 -end-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center tabular-nums">
                {alerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute end-0 mt-2 w-80 sm:w-96 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {t.app.notifications} ({alerts.length})
                  </span>
                  <button
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {alerts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-600 dark:text-slate-300">
                      {t.app.noNotifications}
                    </div>
                  ) : (
                    alerts.map((al) => (
                      <button
                        key={al.id}
                        onClick={() => {
                          if (al.tab === 'bordereau' && al.articleId) {
                            navigateToTarget({
                              type: 'article',
                              id: al.articleId,
                              tab: 'bordereau',
                            });
                          } else {
                            navigateToTarget({
                              type: 'filter',
                              id: 'open-nc',
                              tab: 'nc',
                              ncFilter: 'open',
                            });
                          }
                          setNotifOpen(false);
                        }}
                        className="w-full text-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start gap-3"
                      >
                        <AlertTriangle
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            al.severity === 'high' ? 'text-red-600' : 'text-amber-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                            {al.title}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono-num">
                            {al.meta}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
