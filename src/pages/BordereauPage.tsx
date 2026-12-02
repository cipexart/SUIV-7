import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  computeLotStats,
  getArticleMarketAmount,
  getArticleProgressPct,
  getArticleRealizedAmount,
  getArticleStatus,
  getMainPrixCount,
  getPendingJournalQtyMap,
  isArticleLateToStart,
} from '../lib/calculations';
import {
  formatCurrencyDH,
  formatMoroccanNumber,
  formatPercent,
  getTodayISO,
} from '../lib/formatters';
import { exportBordereauToExcel } from '../lib/exporters';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { Article, ArticleStatus, BordereauStatusFilter, Lot } from '../types/vrd';

export const BordereauPage: React.FC = () => {
  const {
    state,
    situationDate,
    globalSearch,
    navigationTarget,
    clearNavigationTarget,
    addLot,
    updateLot,
    deleteLot,
    updateArticle,
    addArticle,
    deleteArticle,
    addToast,
  } = useProject();
  const { lang, t } = useI18n();
  const today = getTodayISO();
  const delayThresholdPct = state.settings.delayThresholdPct ?? 10;

  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [fromDashboardFilter, setFromDashboardFilter] = useState(false);

  const [localSearch, setLocalSearch] = useState('');
  const [lotFilter, setLotFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<BordereauStatusFilter>('all');
  const [groupByLot, setGroupByLot] = useState(true);
  const [sortBy, setSortBy] = useState<'prix' | 'amount' | 'progress'>('prix');
  const [sortAsc, setSortAsc] = useState(true);

  // Article Create/Edit Modal
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [showArticleModal, setShowArticleModal] = useState(false);
  const [artForm, setArtForm] = useState({
    lotId: state.lots[0]?.id || 'lot-1',
    prixNo: '44-N',
    designationFr: '',
    designationAr: '',
    unit: 'm²',
    qtyMarket: 100,
    puHT: 250,
    officialPrintedAmount: '' as string | number,
    qtyRealized: 0,
    plannedStart: today,
    plannedEnd: today,
    actualStart: '',
    actualEnd: '',
    isCritical: false,
    isPaused: false,
    isNewPrice: true,
    avenantRef: 'Avenant N°01 (Art. 31 CCAP)',
  });

  // Lot Create/Edit Modal
  const [editingLot, setEditingLot] = useState<Lot | null>(null);
  const [showLotModal, setShowLotModal] = useState(false);
  const [lotForm, setLotForm] = useState({
    code: 'LOT 7',
    nameFr: '',
    nameAr: '',
    officialTotalHT: 0,
    color: '#0f4c81',
  });

  const query = (localSearch || globalSearch).trim().toLowerCase();

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'bordereau') return;
    setLocalSearch('');

    if (navigationTarget.type === 'lot') {
      setGroupByLot(true);
      setLotFilter(navigationTarget.lotId || navigationTarget.id);
      setStatusFilter(navigationTarget.statusFilter || 'all');
      setFromDashboardFilter(true);
      setHighlightedId(navigationTarget.id);
    } else if (navigationTarget.type === 'filter') {
      setGroupByLot(true);
      setLotFilter(navigationTarget.lotId || 'all');
      setStatusFilter(navigationTarget.statusFilter || 'all');
      setFromDashboardFilter(true);
      setHighlightedId(null);
    } else if (navigationTarget.type === 'article') {
      setLotFilter(navigationTarget.lotId || 'all');
      setStatusFilter(navigationTarget.statusFilter || 'all');
      setFromDashboardFilter(Boolean(navigationTarget.statusFilter && navigationTarget.statusFilter !== 'all'));
      setHighlightedId(navigationTarget.id);
    }

    const scrollTimer =
      navigationTarget.type === 'lot' || navigationTarget.type === 'article'
        ? window.setTimeout(() => {
            const selector =
              navigationTarget.type === 'lot'
                ? `[data-lot-id="${navigationTarget.id}"]`
                : `[data-article-id="${navigationTarget.id}"]`;
            const el = document.querySelector(selector);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 60)
        : undefined;

    const clearHighlightTimer =
      navigationTarget.type === 'lot' || navigationTarget.type === 'article'
        ? window.setTimeout(() => {
            setHighlightedId(null);
          }, 2800)
        : undefined;

    clearNavigationTarget();
    return () => {
      if (scrollTimer) window.clearTimeout(scrollTimer);
      if (clearHighlightTimer) window.clearTimeout(clearHighlightTimer);
    };
  }, [navigationTarget, clearNavigationTarget]);

  const filteredArticles = useMemo(() => {
    return state.articles
      .filter((a) => {
        if (lotFilter !== 'all' && a.lotId !== lotFilter) return false;
        if (statusFilter === 'to_start') {
          if (!isArticleLateToStart(a, situationDate)) return false;
        } else if (statusFilter !== 'all') {
          const st = getArticleStatus(a, situationDate, delayThresholdPct);
          if (st !== statusFilter) return false;
        }
        if (query) {
          const text = `${a.prixNo} ${a.designationFr} ${a.designationAr} ${a.unit}`.toLowerCase();
          if (!text.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'amount') {
          cmp = getArticleMarketAmount(a) - getArticleMarketAmount(b);
        } else if (sortBy === 'progress') {
          cmp = getArticleProgressPct(a) - getArticleProgressPct(b);
        } else {
          cmp = a.prixNo.localeCompare(b.prixNo, undefined, { numeric: true });
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [state.articles, lotFilter, statusFilter, query, sortBy, sortAsc, situationDate, delayThresholdPct]);

  const mainPrixCount = useMemo(() => getMainPrixCount(state.articles), [state.articles]);

  const pendingJournalMap = useMemo(
    () => getPendingJournalQtyMap(state.attachements, state.journal),
    [state.attachements, state.journal]
  );

  const lotStats = useMemo(
    () => computeLotStats(state.lots, state.articles, situationDate, delayThresholdPct),
    [state.lots, state.articles, situationDate, delayThresholdPct]
  );

  const generalCalculatedHT = useMemo(
    () => state.articles.reduce((s, a) => s + getArticleMarketAmount(a), 0),
    [state.articles]
  );
  const generalOfficialHT = useMemo(
    () =>
      state.lots.reduce((s, l) => s + l.officialTotalHT, 0) +
      state.articles
        .filter((a) => a.isNewPrice)
        .reduce((s, a) => s + getArticleMarketAmount(a), 0),
    [state.lots, state.articles]
  );
  const generalRealizedHT = useMemo(
    () => state.articles.reduce((s, a) => s + getArticleRealizedAmount(a), 0),
    [state.articles]
  );

  const openCreateArticle = () => {
    setEditingArticle(null);
    setArtForm({
      lotId: state.lots[0]?.id || 'lot-1',
      prixNo: `${state.articles.length + 1}-N`,
      designationFr: '',
      designationAr: '',
      unit: 'm²',
      qtyMarket: 100,
      puHT: 250,
      officialPrintedAmount: '',
      qtyRealized: 0,
      plannedStart: today,
      plannedEnd: state.articles[0]?.plannedEnd || today,
      actualStart: '',
      actualEnd: '',
      isCritical: false,
      isPaused: false,
      isNewPrice: true,
      avenantRef: 'Avenant N°01 (Art. 31 CCAP)',
    });
    setShowArticleModal(true);
  };

  const openEditArticle = (a: Article) => {
    setEditingArticle(a);
    setArtForm({
      lotId: a.lotId,
      prixNo: a.prixNo,
      designationFr: a.designationFr,
      designationAr: a.designationAr,
      unit: a.unit,
      qtyMarket: a.qtyMarket,
      puHT: a.puHT,
      officialPrintedAmount: a.officialPrintedAmount ?? '',
      qtyRealized: a.qtyRealized,
      plannedStart: a.plannedStart,
      plannedEnd: a.plannedEnd,
      actualStart: a.actualStart || '',
      actualEnd: a.actualEnd || '',
      isCritical: !!a.isCritical,
      isPaused: !!a.isPaused,
      isNewPrice: !!a.isNewPrice,
      avenantRef: a.avenantRef || '',
    });
    setShowArticleModal(true);
  };

  const handleSaveArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!artForm.designationFr.trim()) return;
    const officialAmt =
      artForm.officialPrintedAmount === '' || artForm.officialPrintedAmount === null
        ? undefined
        : Number(artForm.officialPrintedAmount);

    const payload: Partial<Article> = {
      lotId: artForm.lotId,
      prixNo: artForm.prixNo.trim(),
      designationFr: artForm.designationFr.trim(),
      designationAr: artForm.designationAr.trim() || artForm.designationFr.trim(),
      unit: artForm.unit.trim() || 'U',
      qtyMarket: Math.max(0, Number(artForm.qtyMarket) || 0),
      puHT: Math.max(0, Number(artForm.puHT) || 0),
      officialPrintedAmount: officialAmt,
      qtyRealized: Math.max(0, Number(artForm.qtyRealized) || 0),
      plannedStart: artForm.plannedStart,
      plannedEnd: artForm.plannedEnd,
      actualStart: artForm.actualStart || undefined,
      actualEnd: artForm.actualEnd || undefined,
      isCritical: artForm.isCritical,
      isPaused: artForm.isPaused,
      isNewPrice: artForm.isNewPrice,
      avenantRef: artForm.avenantRef.trim() || undefined,
    };

    if (editingArticle) {
      updateArticle(editingArticle.id, payload);
    } else {
      addArticle({
        id: `art-${Date.now()}`,
        ...(payload as Omit<Article, 'id'>),
      });
    }
    setShowArticleModal(false);
    addToast(t.app.saved);
  };

  const openCreateLot = () => {
    setEditingLot(null);
    setLotForm({
      code: `LOT ${state.lots.length + 1}`,
      nameFr: '',
      nameAr: '',
      officialTotalHT: 0,
      color: '#0f4c81',
    });
    setShowLotModal(true);
  };

  const openEditLot = (lot: Lot) => {
    setEditingLot(lot);
    setLotForm({
      code: lot.code,
      nameFr: lot.nameFr,
      nameAr: lot.nameAr,
      officialTotalHT: lot.officialTotalHT,
      color: lot.color,
    });
    setShowLotModal(true);
  };

  const handleSaveLot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lotForm.nameFr.trim()) return;
    if (editingLot) {
      updateLot(editingLot.id, {
        code: lotForm.code.trim(),
        nameFr: lotForm.nameFr.trim(),
        nameAr: lotForm.nameAr.trim() || lotForm.nameFr.trim(),
        officialTotalHT: Math.max(0, Number(lotForm.officialTotalHT) || 0),
        color: lotForm.color,
      });
    } else {
      addLot({
        id: `lot-${Date.now()}`,
        code: lotForm.code.trim(),
        nameFr: lotForm.nameFr.trim(),
        nameAr: lotForm.nameAr.trim() || lotForm.nameFr.trim(),
        officialTotalHT: Math.max(0, Number(lotForm.officialTotalHT) || 0),
        color: lotForm.color,
      });
    }
    setShowLotModal(false);
    addToast(t.app.saved);
  };

  const renderArticleRow = (a: Article) => {
    const mkt = getArticleMarketAmount(a);
    const real = getArticleRealizedAmount(a);
    const pct = getArticleProgressPct(a);
    const st = getArticleStatus(a, situationDate, delayThresholdPct);
    const lateToStart = isArticleLateToStart(a, situationDate);
    const pendingJournal = pendingJournalMap.get(a.id) ?? 0;
    const isOverrun = a.qtyRealized > a.qtyMarket && a.qtyMarket > 0;
    const hasCpsDiscrepancy = a.officialPrintedAmount !== undefined && a.officialPrintedAmount !== mkt;

    const isHighlighted = highlightedId === a.id;

    return (
      <tr
        key={a.id}
        data-article-id={a.id}
        className={`border-b border-slate-100 dark:border-slate-800/80 transition-colors text-xs ${
          isHighlighted
            ? 'bg-orange-50/90 dark:bg-orange-950/35 ring-2 ring-inset ring-orange-500'
            : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
        }`}
      >
        <td className="px-3 py-2.5 font-mono-num font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
          <div>{a.prixNo}</div>
          {a.isNewPrice && (
            <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              Art. 31
            </span>
          )}
        </td>
        <td className="px-3 py-2.5 min-w-[230px] max-w-md">
          <div className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
            {lang === 'ar' ? a.designationAr : a.designationFr}
          </div>
          {hasCpsDiscrepancy && (
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t.bordereau.discrepancyAlert}: CPS = {formatCurrencyDH(a.officialPrintedAmount!)}
              </span>
            </div>
          )}
          {a.avenantRef && (
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{a.avenantRef}</div>
          )}
        </td>
        <td className="px-2.5 py-2.5 text-center font-medium text-slate-700 dark:text-slate-200">
          {a.unit}
        </td>
        <td className="px-3 py-2.5 text-end font-mono-num font-medium text-slate-800 dark:text-slate-200">
          {formatMoroccanNumber(a.qtyMarket, 0)}
        </td>
        <td className="px-3 py-2.5 text-end font-mono-num font-medium text-slate-800 dark:text-slate-200">
          {formatMoroccanNumber(a.puHT, 2)}
        </td>
        <td className="px-3 py-2.5 text-end font-mono-num font-semibold text-slate-900 dark:text-slate-100">
          {formatMoroccanNumber(mkt, 2)}
        </td>
        <td className="px-3 py-2.5 text-end">
          <input
            type="number"
            min={0}
            step="any"
            value={a.qtyRealized}
            onChange={(e) =>
              updateArticle(a.id, { qtyRealized: Math.max(0, Number(e.target.value) || 0) })
            }
            className={`w-24 text-end font-mono-num px-2 py-1 rounded-lg border bg-white dark:bg-slate-800 outline-none focus:border-sky-500 ${
              isOverrun
                ? 'border-red-500 text-red-700 dark:text-red-400 font-bold'
                : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
            }`}
          />
          {pendingJournal > 0 && (
            <div className="text-xs text-sky-700 dark:text-sky-400 font-semibold mt-0.5 font-mono-num">
              {lang === 'ar'
                ? `منها +${formatMoroccanNumber(pendingJournal, 2)} (يومية)`
                : `dont +${formatMoroccanNumber(pendingJournal, 2)} (Journal)`}
            </div>
          )}
          {isOverrun && (
            <div className="text-xs text-red-600 dark:text-red-400 font-semibold mt-0.5 flex items-center justify-end gap-1">
              <AlertTriangle className="h-3 w-3" />
              <span>+{formatMoroccanNumber(pct - 100, 1)}%</span>
            </div>
          )}
        </td>
        <td className="px-3 py-2.5 text-end font-mono-num">
          <div className="font-bold text-slate-900 dark:text-slate-100">
            {formatPercent(pct, 1)}
          </div>
          <div className="h-1 w-16 ms-auto mt-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full ${isOverrun ? 'bg-red-600' : 'bg-emerald-600'}`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
        </td>
        <td className="px-3 py-2.5 text-end font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
          {formatMoroccanNumber(real, 2)}
        </td>
        <td className="px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1">
            <StatusBadge status={st} />
            {lateToStart && <StatusBadge status="to_start" />}
            <button
              onClick={() => updateArticle(a.id, { isPaused: !a.isPaused })}
              title={a.isPaused ? 'Reprendre' : 'Arrêter'}
              className="text-xs text-slate-600 dark:text-slate-300 hover:text-orange-600 px-1"
            >
              {a.isPaused ? '▶' : '⏸'}
            </button>
          </div>
        </td>
        <td className="px-3 py-2.5 font-mono-num text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={a.plannedStart}
              onChange={(e) => updateArticle(a.id, { plannedStart: e.target.value })}
              className="px-1 py-0.5 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-transparent text-xs w-[114px]"
            />
            <span>→</span>
            <input
              type="date"
              value={a.plannedEnd}
              onChange={(e) => updateArticle(a.id, { plannedEnd: e.target.value })}
              className="px-1 py-0.5 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-transparent text-xs w-[114px]"
            />
          </div>
        </td>
        <td className="px-2.5 py-2.5 text-end whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => openEditArticle(a)}
              title={t.app.edit}
              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <ConfirmDeleteButton
              onConfirm={() => {
                deleteArticle(a.id);
                addToast(t.app.deleted, 'info');
              }}
            />
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-4 animate-page-in">
      {/* CPS Arithmetic Discrepancy Notice */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold">{t.bordereau.discrepancyAlert}</div>
          <p className="leading-relaxed opacity-90">{t.bordereau.discrepancyExplain}</p>
        </div>
      </div>

      {/* Active Filter Banner & Unified Counter */}
      {(fromDashboardFilter || lotFilter !== 'all' || statusFilter !== 'all') && (
        <div className="rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/90 dark:bg-sky-950/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-sky-900 dark:text-sky-200">
            <span>{t.bordereau.filterActiveBanner}:</span>
            <span className="font-mono-num font-bold">
              {filteredArticles.length} / {state.articles.length} {t.dashboard.articlesUnit} ({mainPrixCount}{' '}
              {t.dashboard.prixUnit})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLotFilter('all');
              setStatusFilter('all');
              setLocalSearch('');
              setFromDashboardFilter(false);
            }}
            className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-sky-800 dark:text-sky-200 font-semibold hover:bg-sky-100 dark:hover:bg-slate-700 transition-colors"
          >
            {t.bordereau.clearFilter}
          </button>
        </div>
      )}

      {/* Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono-num font-bold text-slate-800 dark:text-slate-100">
            {state.articles.length} {t.dashboard.articlesUnit} · {mainPrixCount} {t.dashboard.prixUnit}
          </span>

          <div className="relative w-56 sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={t.app.searchPlaceholder}
              className="w-full ps-8 pe-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={lotFilter}
            onChange={(e) => {
              setLotFilter(e.target.value);
              setFromDashboardFilter(false);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
          >
            <option value="all">{t.app.all} (Lots)</option>
            {state.lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {lang === 'ar' ? l.nameAr : l.nameFr}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as BordereauStatusFilter);
              setFromDashboardFilter(false);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
          >
            <option value="all">
              {t.app.all} ({t.app.status})
            </option>
            {(['not_started', 'in_progress', 'completed', 'delayed', 'paused'] as ArticleStatus[]).map(
              (st) => (
                <option key={st} value={st}>
                  {(t.statuses as Record<string, string>)[st]}
                </option>
              )
            )}
            <option value="to_start">{t.bordereau.toStartOnly}</option>
          </select>

          <button
            onClick={() => setGroupByLot((g) => !g)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
              groupByLot
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-transparent'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{groupByLot ? t.bordereau.groupByLot : t.bordereau.flatView}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openCreateLot}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FolderPlus className="h-3.5 w-3.5 text-sky-600" />
            <span>{t.app.addLot}</span>
          </button>

          <button
            onClick={openCreateArticle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.bordereau.addNewPrice}</span>
          </button>

          <button
            onClick={() => exportBordereauToExcel(state.articles, state.lots, lang)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.app.exportExcel}</span>
          </button>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                <th className="px-3 py-3 text-start">
                  <button
                    onClick={() => {
                      setSortBy('prix');
                      setSortAsc((s) => (sortBy === 'prix' ? !s : true));
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>{t.bordereau.prixNo}</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-start">{t.bordereau.designation}</th>
                <th className="px-2.5 py-3 text-center">{t.bordereau.unit}</th>
                <th className="px-3 py-3 text-end">{t.bordereau.qtyMarket}</th>
                <th className="px-3 py-3 text-end">{t.bordereau.puHT}</th>
                <th className="px-3 py-3 text-end">
                  <button
                    onClick={() => {
                      setSortBy('amount');
                      setSortAsc((s) => (sortBy === 'amount' ? !s : false));
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>{t.bordereau.amountMarket}</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-end">{t.bordereau.qtyRealized}</th>
                <th className="px-3 py-3 text-end">
                  <button
                    onClick={() => {
                      setSortBy('progress');
                      setSortAsc((s) => (sortBy === 'progress' ? !s : false));
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>{t.bordereau.pctRealized}</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-end">{t.bordereau.amountRealized}</th>
                <th className="px-3 py-3 text-start">{t.app.status}</th>
                <th className="px-3 py-3 text-start">{t.bordereau.plannedDates}</th>
                <th className="px-3 py-3 text-end">{t.app.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredArticles.length === 0 && state.lots.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-xs text-slate-500">
                    {t.app.noResults}
                  </td>
                </tr>
              ) : groupByLot ? (
                state.lots.map((lot) => {
                  const lotRows = filteredArticles.filter((a) => a.lotId === lot.id);
                  if (lotRows.length === 0 && (query || lotFilter !== 'all' || statusFilter !== 'all')) {
                    return null;
                  }
                  const ls = lotStats.find((s) => s.lot.id === lot.id)!;
                  return (
                    <React.Fragment key={lot.id}>
                      <tr
                        data-lot-id={lot.id}
                        className={`border-b border-slate-200 dark:border-slate-700 transition-colors ${
                          highlightedId === lot.id
                            ? 'bg-sky-50 dark:bg-sky-950/40 ring-2 ring-inset ring-sky-500'
                            : 'bg-slate-100/80 dark:bg-slate-800/90'
                        }`}
                      >
                        <td colSpan={12} className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                              <span
                                className="h-3 w-3 rounded-xs"
                                style={{ backgroundColor: lot.color }}
                              />
                              <span>
                                {lot.code} — {lang === 'ar' ? lot.nameAr : lot.nameFr}
                              </span>
                              <button
                                type="button"
                                onClick={() => openEditLot(lot)}
                                title={t.app.editLot}
                                className="p-1 rounded-md text-slate-500 hover:text-sky-600 hover:bg-white dark:hover:bg-slate-700"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <ConfirmDeleteButton
                                onConfirm={() => {
                                  deleteLot(lot.id);
                                  addToast(t.app.deleted, 'info');
                                }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-4 font-mono-num text-xs text-slate-800 dark:text-slate-100">
                              <span>
                                {t.bordereau.calculatedLotTotal}:{' '}
                                <strong>{formatCurrencyDH(ls.calculatedTotalHT)}</strong>
                              </span>
                              <span>
                                {t.bordereau.officialLotTotal}:{' '}
                                <strong>{formatCurrencyDH(ls.officialTotalHT)}</strong>
                              </span>
                              {Math.abs(ls.discrepancyHT) > 0.01 && (
                                <span className="text-amber-700 dark:text-amber-400 font-bold">
                                  {t.bordereau.discrepancyAlert}: +
                                  {formatCurrencyDH(ls.discrepancyHT)}
                                </span>
                              )}
                              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                {t.dashboard.realized}: {formatCurrencyDH(ls.realizedHT)} (
                                {formatPercent(ls.progressPct, 1)})
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                      {lotRows.map(renderArticleRow)}
                    </React.Fragment>
                  );
                })
              ) : (
                filteredArticles.map(renderArticleRow)
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f2942] text-white text-xs font-bold">
                <td colSpan={5} className="px-4 py-3">
                  {t.bordereau.generalTotalCalculated} / {t.bordereau.generalTotalOfficial}
                </td>
                <td className="px-3 py-3 text-end font-mono-num">
                  <div>{formatCurrencyDH(generalCalculatedHT)}</div>
                  <div className="text-xs text-orange-300">
                    CPS: {formatCurrencyDH(generalOfficialHT)}
                  </div>
                </td>
                <td colSpan={2} className="px-3 py-3 text-end font-mono-num">
                  {formatPercent(
                    generalOfficialHT > 0 ? (generalRealizedHT / generalOfficialHT) * 100 : 0,
                    2
                  )}
                </td>
                <td className="px-3 py-3 text-end font-mono-num text-emerald-300">
                  {formatCurrencyDH(generalRealizedHT)}
                </td>
                <td colSpan={3} className="px-3 py-3 text-xs font-normal text-slate-200 font-mono-num">
                  TVA {Math.round(state.settings.tvaRate * 100)}%: {formatCurrencyDH(generalOfficialHT * state.settings.tvaRate)} · TTC:{' '}
                  {formatCurrencyDH(generalOfficialHT * (1 + state.settings.tvaRate))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Article Modal */}
      {showArticleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingArticle ? `${t.app.edit} — ${editingArticle.prixNo}` : t.bordereau.addNewPrice}
              </h3>
              <button
                onClick={() => setShowArticleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveArticle} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    Lot
                  </label>
                  <select
                    value={artForm.lotId}
                    onChange={(e) => setArtForm({ ...artForm, lotId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {state.lots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code} — {lang === 'ar' ? l.nameAr : l.nameFr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    {t.bordereau.prixNo}
                  </label>
                  <input
                    required
                    value={artForm.prixNo}
                    onChange={(e) => setArtForm({ ...artForm, prixNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Désignation (FR)
                </label>
                <input
                  required
                  value={artForm.designationFr}
                  onChange={(e) => setArtForm({ ...artForm, designationFr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  التعيين (AR)
                </label>
                <input
                  value={artForm.designationAr}
                  onChange={(e) => setArtForm({ ...artForm, designationAr: e.target.value })}
                  dir="rtl"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.unit}</label>
                  <input
                    value={artForm.unit}
                    onChange={(e) => setArtForm({ ...artForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.qtyMarket}</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={artForm.qtyMarket}
                    onChange={(e) => setArtForm({ ...artForm, qtyMarket: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.puHT}</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={artForm.puHT}
                    onChange={(e) => setArtForm({ ...artForm, puHT: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.qtyRealized}</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={artForm.qtyRealized}
                    onChange={(e) => setArtForm({ ...artForm, qtyRealized: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    {t.bordereau.plannedDates} (Début)
                  </label>
                  <input
                    type="date"
                    value={artForm.plannedStart}
                    onChange={(e) => setArtForm({ ...artForm, plannedStart: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.bordereau.plannedDates} (Fin)
                  </label>
                  <input
                    type="date"
                    value={artForm.plannedEnd}
                    onChange={(e) => setArtForm({ ...artForm, plannedEnd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.avenantRef}</label>
                  <input
                    value={artForm.avenantRef}
                    onChange={(e) => setArtForm({ ...artForm, avenantRef: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-5">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={artForm.isCritical}
                      onChange={(e) => setArtForm({ ...artForm, isCritical: e.target.checked })}
                    />
                    <span>{t.gantt.criticalPath}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={artForm.isPaused}
                      onChange={(e) => setArtForm({ ...artForm, isPaused: e.target.checked })}
                    />
                    <span>{t.statuses.paused}</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowArticleModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  {t.app.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700"
                >
                  {t.app.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Lot Modal */}
      {showLotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingLot ? t.app.editLot : t.app.addLot}
              </h3>
              <button onClick={() => setShowLotModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveLot} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Code</label>
                  <input
                    required
                    value={lotForm.code}
                    onChange={(e) => setLotForm({ ...lotForm, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Couleur</label>
                  <input
                    type="color"
                    value={lotForm.color}
                    onChange={(e) => setLotForm({ ...lotForm, color: e.target.value })}
                    className="w-full h-9 px-1 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nom du Lot (FR)</label>
                <input
                  required
                  value={lotForm.nameFr}
                  onChange={(e) => setLotForm({ ...lotForm, nameFr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">اسم الشطر (AR)</label>
                <input
                  dir="rtl"
                  value={lotForm.nameAr}
                  onChange={(e) => setLotForm({ ...lotForm, nameAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {t.bordereau.officialLotTotal} (HT)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={lotForm.officialTotalHT}
                  onChange={(e) => setLotForm({ ...lotForm, officialTotalHT: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLotModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  {t.app.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white font-semibold"
                >
                  {t.app.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
