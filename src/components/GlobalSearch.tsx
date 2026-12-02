import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  ChevronRight,
  FileSpreadsheet,
  FolderKanban,
  Layers,
  Search,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  computeDecompteForAttachement,
  computeLotStats,
  getArticleMarketAmount,
  getArticleProgressPct,
  getArticleStatus,
} from '../lib/calculations';
import {
  formatCurrencyDH,
  formatDateDMY,
  formatMoroccanNumber,
  formatPercent,
} from '../lib/formatters';
import { Article, Attachement, Lot, NavTab } from '../types/vrd';

type SearchCategory = 'all' | 'lots' | 'articles' | 'attachements';

interface SearchResultItem {
  key: string;
  category: 'lot' | 'article' | 'attachement';
  id: string;
  tab: NavTab;
  lot?: Lot;
  article?: Article;
  attachement?: Attachement;
}

const HighlightMatch: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-amber-200/90 dark:bg-amber-500/35 text-slate-950 dark:text-amber-100 rounded-xs px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const GlobalSearch: React.FC = () => {
  const { state, situationDate, globalSearch, setGlobalSearch, navigateToTarget } = useProject();
  const { lang, t, isRTL } = useI18n();
  const delayThresholdPct = state.settings.delayThresholdPct ?? 10;

  const [isOpen, setIsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const query = globalSearch.trim().toLowerCase();

  // Ctrl+K / Cmd+K shortcut to focus global search
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          setIsOpen(true);
          desktopInputRef.current?.focus();
          desktopInputRef.current?.select();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Close desktop dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const lotMap = useMemo(() => new Map(state.lots.map((l) => [l.id, l])), [state.lots]);
  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );
  const lotStatsMap = useMemo(() => {
    const stats = computeLotStats(state.lots, state.articles, situationDate, delayThresholdPct);
    return new Map(stats.map((s) => [s.lot.id, s]));
  }, [state.lots, state.articles, situationDate, delayThresholdPct]);

  const matchedLots = useMemo(() => {
    if (!query) return state.lots;
    return state.lots.filter((l) => {
      const hay = `${l.code} ${l.nameFr} ${l.nameAr} lot شطر`.toLowerCase();
      return hay.includes(query);
    });
  }, [state.lots, query]);

  const matchedArticles = useMemo(() => {
    if (!query) return state.articles.slice(0, 8);
    return state.articles.filter((a) => {
      const parentLot = lotMap.get(a.lotId);
      const hay = `${a.prixNo} ${a.designationFr} ${a.designationAr} ${a.unit} ${
        a.avenantRef || ''
      } ${parentLot?.code || ''} ${parentLot?.nameFr || ''} ${parentLot?.nameAr || ''}`.toLowerCase();
      return hay.includes(query);
    });
  }, [state.articles, lotMap, query]);

  const matchedAttachements = useMemo(() => {
    if (!query) return state.attachements;
    return state.attachements.filter((att) => {
      const statusFr = (t.statuses as Record<string, string>)[att.status] || '';
      const lineText = att.lines
        .map((ln) => {
          const art = articleMap.get(ln.articleId);
          return `${ln.location} ${ln.notes} ${art?.prixNo || ''} ${art?.designationFr || ''} ${
            art?.designationAr || ''
          }`;
        })
        .join(' ');
      const hay = `${att.number} ${att.date} ${att.periodStart} ${att.periodEnd} ${
        att.notes || ''
      } ${att.status} ${statusFr} ${lineText} attachement decompte كشف`.toLowerCase();
      return hay.includes(query);
    });
  }, [state.attachements, articleMap, query, t.statuses]);

  const visibleLots = category === 'all' || category === 'lots' ? matchedLots : [];
  const visibleArticles =
    category === 'all' || category === 'articles'
      ? matchedArticles.slice(0, category === 'articles' ? 30 : 12)
      : [];
  const visibleAttachements =
    category === 'all' || category === 'attachements' ? matchedAttachements : [];

  const flatResults: SearchResultItem[] = useMemo(() => {
    const items: SearchResultItem[] = [];
    visibleLots.forEach((lot) =>
      items.push({ key: `lot-${lot.id}`, category: 'lot', id: lot.id, tab: 'bordereau', lot })
    );
    visibleArticles.forEach((article) =>
      items.push({
        key: `art-${article.id}`,
        category: 'article',
        id: article.id,
        tab: 'bordereau',
        article,
      })
    );
    visibleAttachements.forEach((attachement) =>
      items.push({
        key: `att-${attachement.id}`,
        category: 'attachement',
        id: attachement.id,
        tab: 'attachements',
        attachement,
      })
    );
    return items;
  }, [visibleLots, visibleArticles, visibleAttachements]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category, isOpen, mobileOpen]);

  // Keep active item visible during keyboard navigation
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const el = container.querySelector(`[data-result-idx="${activeIndex}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleSelect = (item: SearchResultItem, overrideTab?: NavTab) => {
    navigateToTarget({
      type: item.category,
      id: item.id,
      tab: overrideTab || item.tab,
    });
    setIsOpen(false);
    setMobileOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && !mobileOpen) {
      if (e.key === 'ArrowDown') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setActiveIndex((i) => (i + 1) % flatResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setActiveIndex((i) => (i - 1 + flatResults.length) % flatResults.length);
      }
    } else if (e.key === 'Enter') {
      if (flatResults[activeIndex]) {
        e.preventDefault();
        handleSelect(flatResults[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setMobileOpen(false);
      desktopInputRef.current?.blur();
    }
  };

  const totalMatches = matchedLots.length + matchedArticles.length + matchedAttachements.length;

  const renderResultsBody = () => {
    let runningIdx = -1;

    return (
      <div className="flex flex-col max-h-[70vh] sm:max-h-[460px]">
        {/* Filter tabs */}
        <div className="px-3 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'all', label: t.app.searchAll, count: totalMatches },
              { id: 'lots', label: t.app.searchLots, count: matchedLots.length },
              { id: 'articles', label: t.app.searchArticles, count: matchedArticles.length },
              {
                id: 'attachements',
                label: t.app.searchAttachements,
                count: matchedAttachements.length,
              },
            ] as { id: SearchCategory; label: string; count: number }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                category === tab.id
                  ? 'bg-[#0f2942] text-white dark:bg-orange-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label} <span className="opacity-75 tabular-nums">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Results list */}
        <div ref={listRef} className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {flatResults.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {t.app.searchEmpty}
            </div>
          ) : (
            <>
              {/* Lots Section */}
              {visibleLots.length > 0 && (
                <div className="py-1.5">
                  <div className="px-3.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    <span>{t.app.searchLots}</span>
                  </div>
                  {visibleLots.map((lot) => {
                    runningIdx += 1;
                    const idx = runningIdx;
                    const isActive = activeIndex === idx;
                    const stat = lotStatsMap.get(lot.id);
                    const title = lang === 'ar' ? lot.nameAr : lot.nameFr;
                    return (
                      <button
                        key={lot.id}
                        type="button"
                        data-result-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() =>
                          handleSelect({
                            key: `lot-${lot.id}`,
                            category: 'lot',
                            id: lot.id,
                            tab: 'bordereau',
                            lot,
                          })
                        }
                        className={`w-full text-start px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'bg-sky-50/90 dark:bg-sky-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-3 w-3 rounded-xs shrink-0"
                            style={{ backgroundColor: lot.color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              <HighlightMatch text={lot.code} query={globalSearch} /> ·{' '}
                              <HighlightMatch text={title} query={globalSearch} />
                            </div>
                            {stat && (
                              <div className="text-xs text-slate-700 dark:text-slate-300 font-mono-num truncate">
                                {formatCurrencyDH(stat.officialTotalHT)} ·{' '}
                                {formatPercent(stat.progressPct, 1)}
                              </div>
                            )}
                          </div>
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 text-slate-400 shrink-0 ${isRTL ? 'rotate-180' : ''}`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Articles Section */}
              {visibleArticles.length > 0 && (
                <div className="py-1.5">
                  <div className="px-3.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <FolderKanban className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                    <span>{t.app.searchArticles}</span>
                  </div>
                  {visibleArticles.map((art) => {
                    runningIdx += 1;
                    const idx = runningIdx;
                    const isActive = activeIndex === idx;
                    const lot = lotMap.get(art.lotId);
                    const pct = getArticleProgressPct(art);
                    const amt = getArticleMarketAmount(art);
                    const st = getArticleStatus(art, situationDate, delayThresholdPct);
                    const title = lang === 'ar' ? art.designationAr : art.designationFr;
                    const item: SearchResultItem = {
                      key: `art-${art.id}`,
                      category: 'article',
                      id: art.id,
                      tab: 'bordereau',
                      article: art,
                    };

                    return (
                      <div
                        key={art.id}
                        data-result-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelect(item)}
                        role="button"
                        tabIndex={-1}
                        className={`w-full text-start px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-sky-50/90 dark:bg-sky-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono-num font-bold text-[#0f2942] dark:text-sky-400 shrink-0">
                              <HighlightMatch text={art.prixNo} query={globalSearch} />
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              <HighlightMatch text={title} query={globalSearch} />
                            </span>
                          </div>
                          <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-1.5">
                            {lot && <span>{lot.code}</span>}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {formatMoroccanNumber(art.qtyMarket, 0)} {art.unit}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{formatCurrencyDH(amt)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatPercent(pct, 0)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{(t.statuses as Record<string, string>)[st]}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelect(item, 'gantt');
                            }}
                            title={t.nav.gantt}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:text-orange-600 dark:hover:text-orange-400"
                          >
                            <CalendarRange className="h-3 w-3" />
                            <span>{t.app.viewInGantt}</span>
                          </button>
                          <ChevronRight
                            className={`h-4 w-4 text-slate-400 ${isRTL ? 'rotate-180' : ''}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Attachements Section */}
              {visibleAttachements.length > 0 && (
                <div className="py-1.5">
                  <div className="px-3.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.app.searchAttachements}</span>
                  </div>
                  {visibleAttachements.map((att) => {
                    runningIdx += 1;
                    const idx = runningIdx;
                    const isActive = activeIndex === idx;
                    const dec = computeDecompteForAttachement(
                      state.attachements,
                      att.id,
                      state.articles,
                      state.settings
                    );

                    return (
                      <button
                        key={att.id}
                        type="button"
                        data-result-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() =>
                          handleSelect({
                            key: `att-${att.id}`,
                            category: 'attachement',
                            id: att.id,
                            tab: 'attachements',
                            attachement: att,
                          })
                        }
                        className={`w-full text-start px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'bg-sky-50/90 dark:bg-sky-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                              <HighlightMatch text={att.number} query={globalSearch} />
                            </span>
                            <span aria-hidden="true" className="text-slate-400">
                              ·
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                              {formatDateDMY(att.periodStart)} → {formatDateDMY(att.periodEnd)}
                            </span>
                          </div>
                          <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span>{(t.statuses as Record<string, string>)[att.status]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {att.lines.length} {t.app.linesLabel}
                            </span>
                            {dec && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatCurrencyDH(dec.periodTravauxHT)} HT
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 text-slate-400 shrink-0 ${isRTL ? 'rotate-180' : ''}`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
          <span>{t.app.searchShortcuts}</span>
          <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
            {flatResults.length} / {totalMatches}
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Global Search Input + Dropdown */}
      <div ref={containerRef} className="relative hidden md:block w-60 lg:w-80">
        <Search className="h-4 w-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
        <input
          ref={desktopInputRef}
          type="text"
          value={globalSearch}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setGlobalSearch(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t.app.searchPlaceholder}
          aria-label={t.app.searchPlaceholder}
          className="w-full ps-9 pe-14 py-2 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none transition-colors"
        />
        {globalSearch ? (
          <button
            type="button"
            onClick={() => {
              setGlobalSearch('');
              desktopInputRef.current?.focus();
            }}
            className="absolute top-1/2 -translate-y-1/2 end-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="hidden lg:inline-block absolute top-1/2 -translate-y-1/2 end-2.5 text-xs font-mono-num text-slate-500 dark:text-slate-400 pointer-events-none">
            Ctrl K
          </span>
        )}

        {isOpen && (
          <div className="absolute end-0 mt-2 w-[min(92vw,540px)] z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            {renderResultsBody()}
          </div>
        )}
      </div>

      {/* Mobile Search Trigger */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
        aria-label={t.app.searchPlaceholder}
      >
        <Search className="h-4 w-4" />
      </button>

      {/* Mobile Search Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col bg-slate-950/60 backdrop-blur-xs p-3 pt-4">
          <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={mobileInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t.app.searchPlaceholder}
                className="flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {t.app.close}
              </button>
            </div>
            {renderResultsBody()}
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
};
