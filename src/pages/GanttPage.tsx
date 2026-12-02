import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Pencil,
  Printer,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  getArticleMarketAmount,
  getArticleProgressPct,
  getArticlesAsOfDate,
  getArticleStatus,
  getContractDates,
  isArticleLateToStart,
} from '../lib/calculations';
import {
  addDaysISO,
  addMonthsISO,
  diffDaysISO,
  formatCurrencyDH,
  formatDateDMY,
  formatMoroccanNumber,
  getTodayISO,
} from '../lib/formatters';
import { exportGanttToPNG } from '../lib/exporters';
import { Article } from '../types/vrd';

type ZoomMode = 'day' | 'week' | 'month';

export const GanttPage: React.FC = () => {
  const {
    state,
    situationDate,
    navigationTarget,
    clearNavigationTarget,
    updateArticle,
    deleteArticle,
    autoScheduleGantt,
    addToast,
  } = useProject();
  const { lang, t, isRTL } = useI18n();

  const [zoom, setZoom] = useState<ZoomMode>('month');
  const [collapsedLots, setCollapsedLots] = useState<Record<string, boolean>>({});
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [editingArt, setEditingArt] = useState<Article | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{
    article: Article;
    x: number;
    y: number;
  } | null>(null);

  const [dragState, setDragState] = useState<{
    articleId: string;
    mode: 'move' | 'resize-start' | 'resize-end';
    startX: number;
    origStart: string;
    origEnd: string;
  } | null>(null);

  const timelineRef = useRef<HTMLDivElement>(null);
  const today = getTodayISO();
  const delayThresholdPct = state.settings.delayThresholdPct ?? 10;

  const effectiveArticles = useMemo(
    () => getArticlesAsOfDate(state.articles, state.attachements, situationDate),
    [state.articles, state.attachements, situationDate]
  );

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'gantt' || navigationTarget.type !== 'article') {
      return;
    }
    const art = state.articles.find((a) => a.id === navigationTarget.id);
    if (art) {
      setCollapsedLots((prev) => ({ ...prev, [art.lotId]: false }));
      if (!art.isCritical) setShowCriticalOnly(false);
    }
    setHighlightedId(navigationTarget.id);
    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(`[data-gantt-article-id="${navigationTarget.id}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const clearTimer = window.setTimeout(() => setHighlightedId(null), 2800);
    clearNavigationTarget();
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [navigationTarget, state.articles, clearNavigationTarget]);

  const { commencementDate, contractualEndDate } = useMemo(
    () => getContractDates(state.settings),
    [state.settings]
  );

  const startISO = commencementDate;
  const endISO = contractualEndDate;
  const totalDays = Math.max(30, diffDaysISO(startISO, endISO));

  const pxPerDay = zoom === 'day' ? 18 : zoom === 'week' ? 6.5 : 2.6;
  const timelineWidth = Math.max(960, Math.round(totalDays * pxPerDay));

  // Build visible flat row list (Lot header + Articles)
  type GanttRow =
    | { type: 'lot'; lotId: string; code: string; title: string; color: string }
    | { type: 'article'; article: Article };

  const rows: GanttRow[] = useMemo(() => {
    const list: GanttRow[] = [];
    for (const lot of state.lots) {
      const lotArts = effectiveArticles.filter(
        (a) => a.lotId === lot.id && (!showCriticalOnly || a.isCritical)
      );
      if (showCriticalOnly && lotArts.length === 0) continue;
      list.push({
        type: 'lot',
        lotId: lot.id,
        code: lot.code,
        title: lang === 'ar' ? lot.nameAr : lot.nameFr,
        color: lot.color,
      });
      if (!collapsedLots[lot.id]) {
        lotArts.forEach((a) => list.push({ type: 'article', article: a }));
      }
    }
    return list;
  }, [state.lots, effectiveArticles, collapsedLots, lang, showCriticalOnly]);

  const rowHeight = 40;

  // Map row index for SVG dependency arrows
  const articleRowIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r, idx) => {
      if (r.type === 'article') map.set(r.article.id, idx);
    });
    return map;
  }, [rows]);

  // Helper to convert ISO date to X coordinate (respects RTL if Arabic!)
  const dateToX = (iso: string) => {
    const d = diffDaysISO(startISO, iso);
    const rawX = (d / totalDays) * timelineWidth;
    return isRTL ? timelineWidth - rawX : rawX;
  };

  // Helper to compute bar left & width in LTR canvas coordinates inside timeline
  const getBarBounds = (sISO: string, eISO: string) => {
    const dStart = diffDaysISO(startISO, sISO);
    const dEnd = diffDaysISO(startISO, eISO);
    const x1 = (dStart / totalDays) * timelineWidth;
    const x2 = (dEnd / totalDays) * timelineWidth;
    const w = Math.max(14, x2 - x1);
    const left = isRTL ? timelineWidth - x1 - w : x1;
    return { left, width: w };
  };

  // Drag & resize pointer handlers
  const handlePointerDownBar = (
    e: React.PointerEvent,
    article: Article,
    mode: 'move' | 'resize-start' | 'resize-end'
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      articleId: article.id,
      mode,
      startX: e.clientX,
      origStart: article.plannedStart,
      origEnd: article.plannedEnd,
    });
  };

  const handlePointerMoveBar = (e: React.PointerEvent) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const signedDx = isRTL ? -dx : dx;
    const deltaDays = Math.round(signedDx / pxPerDay);
    if (deltaDays === 0) return;

    if (dragState.mode === 'move') {
      updateArticle(dragState.articleId, {
        plannedStart: addDaysISO(dragState.origStart, deltaDays),
        plannedEnd: addDaysISO(dragState.origEnd, deltaDays),
      });
    } else if (dragState.mode === 'resize-start') {
      const nextStart = addDaysISO(dragState.origStart, deltaDays);
      if (diffDaysISO(nextStart, dragState.origEnd) >= 5) {
        updateArticle(dragState.articleId, { plannedStart: nextStart });
      }
    } else if (dragState.mode === 'resize-end') {
      const nextEnd = addDaysISO(dragState.origEnd, deltaDays);
      if (diffDaysISO(dragState.origStart, nextEnd) >= 5) {
        updateArticle(dragState.articleId, { plannedEnd: nextEnd });
      }
    }
  };

  const handlePointerUpBar = () => {
    if (dragState) {
      setDragState(null);
      addToast(t.app.saved, 'info');
    }
  };

  // Build timeline ticks (Months or Weeks)
  const timelineTicks = useMemo(() => {
    const ticks: { label: string; left: number; width: number }[] = [];
    if (zoom === 'month') {
      for (let m = 0; m < state.settings.durationMonths; m++) {
        const ms = m === 0 ? startISO : addMonthsISO(startISO, m);
        const me = addMonthsISO(startISO, m + 1);
        const { left, width } = getBarBounds(ms, me);
        ticks.push({ label: `M${m + 1} (${formatDateDMY(ms).slice(3)})`, left, width });
      }
    } else if (zoom === 'week') {
      const weeks = Math.ceil(totalDays / 7);
      for (let w = 0; w < weeks; w++) {
        const ws = addDaysISO(startISO, w * 7);
        const we = addDaysISO(startISO, (w + 1) * 7);
        const { left, width } = getBarBounds(ws, we);
        ticks.push({ label: `S${w + 1}`, left, width });
      }
    } else {
      for (let d = 0; d < totalDays; d += 2) {
        const ds = addDaysISO(startISO, d);
        const de = addDaysISO(startISO, d + 2);
        const { left, width } = getBarBounds(ds, de);
        ticks.push({ label: formatDateDMY(ds).slice(0, 5), left, width });
      }
    }
    return ticks;
  }, [zoom, state.settings.durationMonths, startISO, totalDays, timelineWidth, isRTL]);

  const statusColorMap: Record<string, string> = {
    not_started: '#94a3b8',
    in_progress: '#2563eb',
    completed: '#16a34a',
    delayed: '#dc2626',
    paused: '#ea580c',
  };

  const todayX = dateToX(situationDate);

  const toggleAllLots = () => {
    const anyOpen = state.lots.some((l) => !collapsedLots[l.id]);
    const next: Record<string, boolean> = {};
    state.lots.forEach((l) => {
      next[l.id] = anyOpen;
    });
    setCollapsedLots(next);
  };

  return (
    <div className="space-y-4 animate-page-in">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom selector */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <ZoomIn className="h-3.5 w-3.5 text-slate-500 mx-1.5" />
            {(['day', 'week', 'month'] as ZoomMode[]).map((z) => (
              <button
                key={z}
                onClick={() => setZoom(z)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  zoom === z
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {z === 'day' ? t.gantt.zoomDay : z === 'week' ? t.gantt.zoomWeek : t.gantt.zoomMonth}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowCriticalOnly((s) => !s)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
              showCriticalOnly
                ? 'bg-orange-600 text-white border-orange-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.gantt.criticalPath}
          </button>

          <button
            onClick={toggleAllLots}
            className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {t.gantt.toggleExpandAll}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              autoScheduleGantt();
              addToast(t.gantt.autoGeneratedToast);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#163b5e] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-orange-400" />
            <span>{t.gantt.autoGenerate}</span>
          </button>

          <button
            onClick={() =>
              exportGanttToPNG(state.lots, state.articles, state.settings, startISO, endISO, lang)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.app.exportPng}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{t.app.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-slate-300 dark:bg-slate-600" />
            {t.gantt.plannedBar}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-slate-400" />
            {t.statuses.not_started}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-blue-600" />
            {t.statuses.in_progress}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-emerald-600" />
            {t.statuses.completed}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-red-600" />
            {t.statuses.delayed}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded bg-orange-600" />
            {t.statuses.paused}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-0.5 bg-red-600" />
            {t.app.today}
          </span>
        </div>
        <span className="text-xs text-slate-600 dark:text-slate-300">{t.gantt.dragHint}</span>
      </div>

      {/* Interactive Split Gantt Canvas */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex">
        {/* Left/Start Sticky Hierarchy Column */}
        <div className="w-64 sm:w-80 shrink-0 border-e border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-10">
          <div className="h-11 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span>{t.bordereau.designation}</span>
            <span className="font-mono-num">{t.bordereau.pctRealized}</span>
          </div>

          <div>
            {rows.map((row) => {
              if (row.type === 'lot') {
                const isCollapsed = !!collapsedLots[row.lotId];
                return (
                  <button
                    key={row.lotId}
                    onClick={() =>
                      setCollapsedLots((prev) => ({ ...prev, [row.lotId]: !prev[row.lotId] }))
                    }
                    style={{ height: rowHeight }}
                    className="w-full px-3 flex items-center justify-between gap-2 bg-slate-100/90 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate">
                        {row.code} · {row.title}
                      </span>
                    </div>
                  </button>
                );
              }

              const a = row.article;
              const pct = getArticleProgressPct(a);
              const lateToStart = isArticleLateToStart(a, situationDate);
              return (
                <div
                  key={a.id}
                  data-gantt-article-id={a.id}
                  style={{ height: rowHeight }}
                  className={`px-3 flex items-center justify-between gap-1.5 border-b border-slate-100 dark:border-slate-800/80 text-xs group transition-colors ${
                    highlightedId === a.id
                      ? 'bg-orange-50/90 dark:bg-orange-950/35 ring-2 ring-inset ring-orange-500'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="font-mono-num font-bold text-slate-700 dark:text-slate-300 shrink-0">
                      {a.prixNo}
                    </span>
                    <span className="truncate text-slate-800 dark:text-slate-200">
                      {lang === 'ar' ? a.designationAr : a.designationFr}
                    </span>
                    {lateToStart && (
                      <span
                        title={t.statuses.to_start}
                        className="px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 text-xs font-semibold shrink-0"
                      >
                        {t.statuses.to_start}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-mono-num text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {formatMoroccanNumber(pct, 0)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingArt({ ...a })}
                      className="opacity-60 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-sky-600"
                      title={t.app.edit}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <ConfirmDeleteButton
                      onConfirm={() => {
                        deleteArticle(a.id);
                        addToast(t.app.deleted, 'info');
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable SVG + Bars Timeline */}
        <div className="flex-1 overflow-x-auto relative" ref={timelineRef} dir="ltr">
          <div style={{ width: timelineWidth }} className="relative select-none">
            {/* Timeline Header */}
            <div className="h-11 relative border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              {timelineTicks.map((tk, i) => (
                <div
                  key={i}
                  style={{ left: tk.left, width: tk.width }}
                  className="absolute top-0 bottom-0 border-r border-slate-200 dark:border-slate-700/70 px-1.5 flex items-center text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-200 truncate"
                >
                  {tk.label}
                </div>
              ))}
            </div>

            {/* Rows + SVG Dependency Overlay */}
            <div
              className="relative"
              style={{ height: rows.length * rowHeight }}
              onPointerMove={handlePointerMoveBar}
              onPointerUp={handlePointerUpBar}
            >
              {/* Grid vertical lines */}
              {timelineTicks.map((tk, i) => (
                <div
                  key={i}
                  style={{ left: tk.left, width: tk.width }}
                  className="absolute top-0 bottom-0 border-r border-slate-100 dark:border-slate-800/60 pointer-events-none"
                />
              ))}

              {/* Reference Date / Today Red Vertical Line */}
              {todayX >= 0 && todayX <= timelineWidth && (
                <div
                  style={{ left: todayX }}
                  className="absolute top-0 bottom-0 w-0.5 bg-red-600 z-20 pointer-events-none"
                >
                  <span className="absolute -top-5 -translate-x-1/2 px-1.5 py-0.5 rounded bg-red-600 text-white text-xs font-bold whitespace-nowrap">
                    {situationDate === today ? t.app.today : formatDateDMY(situationDate)}
                  </span>
                </div>
              )}

              {/* SVG Dependency Arrows */}
              <svg
                width={timelineWidth}
                height={rows.length * rowHeight}
                className="absolute inset-0 pointer-events-none z-10"
              >
                <defs>
                  <marker
                    id="ganttArrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#f97316" />
                  </marker>
                </defs>
                {rows.map((r, rowIdx) => {
                  if (r.type !== 'article' || !r.article.dependsOn) return null;
                  const targetBounds = getBarBounds(r.article.plannedStart, r.article.plannedEnd);
                  const targetY = rowIdx * rowHeight + rowHeight / 2;
                  const targetX = isRTL ? targetBounds.left + targetBounds.width : targetBounds.left;

                  return r.article.dependsOn.map((depId) => {
                    const depIdx = articleRowIndexMap.get(depId);
                    if (depIdx === undefined) return null;
                    const depRow = rows[depIdx];
                    if (depRow.type !== 'article') return null;
                    const srcBounds = getBarBounds(
                      depRow.article.plannedStart,
                      depRow.article.plannedEnd
                    );
                    const srcY = depIdx * rowHeight + rowHeight / 2;
                    const srcX = isRTL ? srcBounds.left : srcBounds.left + srcBounds.width;
                    const midX = isRTL ? srcX - 10 : srcX + 10;

                    return (
                      <path
                        key={`${depId}->${r.article.id}`}
                        d={`M ${srcX} ${srcY} L ${midX} ${srcY} L ${midX} ${targetY} L ${targetX} ${targetY}`}
                        fill="none"
                        stroke="#f97316"
                        strokeOpacity={0.65}
                        strokeWidth={1.3}
                        markerEnd="url(#ganttArrow)"
                      />
                    );
                  });
                })}
              </svg>

              {/* Row Bars */}
              {rows.map((row, idx) => {
                if (row.type === 'lot') {
                  return (
                    <div
                      key={row.lotId}
                      style={{ height: rowHeight }}
                      className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/40"
                    />
                  );
                }

                const a = row.article;
                const { left, width } = getBarBounds(a.plannedStart, a.plannedEnd);
                const pct = Math.min(100, Math.max(0, getArticleProgressPct(a)));
                const st = getArticleStatus(a, situationDate, delayThresholdPct);
                const barColor = statusColorMap[st] || '#2563eb';

                return (
                  <div
                    key={a.id}
                    style={{ height: rowHeight }}
                    className="relative border-b border-slate-100 dark:border-slate-800/70"
                  >
                    {/* Dual Bar Container (Draggable + Resizable) */}
                    <div
                      style={{ left, width }}
                      onPointerDown={(e) => handlePointerDownBar(e, a, 'move')}
                      onMouseEnter={(e) =>
                        setHoveredInfo({ article: a, x: e.clientX, y: e.clientY })
                      }
                      onMouseMove={(e) =>
                        setHoveredInfo({ article: a, x: e.clientX, y: e.clientY })
                      }
                      onMouseLeave={() => setHoveredInfo(null)}
                      className={`absolute top-1.5 bottom-1.5 rounded-lg cursor-grab active:cursor-grabbing group ${
                        a.isCritical ? 'ring-1 ring-orange-500/80' : ''
                      }`}
                    >
                      {/* Planned gray bar */}
                      <div className="h-2.5 w-full rounded-t-md bg-slate-300 dark:bg-slate-700" />

                      {/* Actual progress bar */}
                      <div className="h-4 w-full rounded-b-md bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`,
                            backgroundColor: barColor,
                            marginLeft: isRTL ? 'auto' : 0,
                          }}
                        />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-mono-num font-bold text-slate-900 dark:text-white mix-blend-normal drop-shadow-xs">
                          {formatMoroccanNumber(pct, 0)}%
                        </span>
                      </div>

                      {/* Left Resize Handle */}
                      <div
                        onPointerDown={(e) => handlePointerDownBar(e, a, 'resize-start')}
                        className="absolute top-0 bottom-0 left-0 w-2 cursor-ew-resize hover:bg-orange-500/50 rounded-l-md"
                      />
                      {/* Right Resize Handle */}
                      <div
                        onPointerDown={(e) => handlePointerDownBar(e, a, 'resize-end')}
                        className="absolute top-0 bottom-0 right-0 w-2 cursor-ew-resize hover:bg-orange-500/50 rounded-r-md"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoveredInfo && !dragState && (
        <div
          style={{
            left: Math.min(window.innerWidth - 290, hoveredInfo.x + 14),
            top: Math.min(window.innerHeight - 160, hoveredInfo.y + 14),
          }}
          className="fixed z-50 w-72 pointer-events-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3 shadow-xl text-xs space-y-1.5"
        >
          <div className="font-bold text-slate-900 dark:text-slate-100">
            {hoveredInfo.article.prixNo} ·{' '}
            {lang === 'ar'
              ? hoveredInfo.article.designationAr
              : hoveredInfo.article.designationFr}
          </div>
          <div className="flex justify-between text-slate-700 dark:text-slate-300 font-mono-num">
            <span>{t.bordereau.plannedDates}:</span>
            <span>
              {formatDateDMY(hoveredInfo.article.plannedStart)} →{' '}
              {formatDateDMY(hoveredInfo.article.plannedEnd)}
            </span>
          </div>
          <div className="flex justify-between text-slate-700 dark:text-slate-200 font-mono-num">
            <span>{t.bordereau.pctRealized}:</span>
            <strong>{formatMoroccanNumber(getArticleProgressPct(hoveredInfo.article), 1)}%</strong>
          </div>
          <div className="flex justify-between text-slate-700 dark:text-slate-200 font-mono-num">
            <span>{t.bordereau.amountMarket}:</span>
            <strong>{formatCurrencyDH(getArticleMarketAmount(hoveredInfo.article), 0)}</strong>
          </div>
          {isArticleLateToStart(hoveredInfo.article, situationDate) && (
            <div className="pt-1">
              <span className="inline-block px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 text-xs font-semibold">
                {t.statuses.to_start}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Quick Edit Gantt Task Modal */}
      {editingArt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold truncate">
                {editingArt.prixNo} · {lang === 'ar' ? editingArt.designationAr : editingArt.designationFr}
              </h3>
              <button onClick={() => setEditingArt(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateArticle(editingArt.id, {
                  plannedStart: editingArt.plannedStart,
                  plannedEnd: editingArt.plannedEnd,
                  qtyRealized: Math.max(0, Number(editingArt.qtyRealized) || 0),
                  isCritical: editingArt.isCritical,
                  isPaused: editingArt.isPaused,
                });
                setEditingArt(null);
                addToast(t.app.saved);
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.plannedDates} (1)</label>
                  <input
                    type="date"
                    value={editingArt.plannedStart}
                    onChange={(e) => setEditingArt({ ...editingArt, plannedStart: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.bordereau.plannedDates} (2)</label>
                  <input
                    type="date"
                    value={editingArt.plannedEnd}
                    onChange={(e) => setEditingArt({ ...editingArt, plannedEnd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {t.bordereau.qtyRealized} ({editingArt.unit} / {editingArt.qtyMarket})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={editingArt.qtyRealized}
                  onChange={(e) =>
                    setEditingArt({ ...editingArt, qtyRealized: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!editingArt.isCritical}
                    onChange={(e) => setEditingArt({ ...editingArt, isCritical: e.target.checked })}
                  />
                  <span>{t.gantt.criticalPath}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!editingArt.isPaused}
                    onChange={(e) => setEditingArt({ ...editingArt, isPaused: e.target.checked })}
                  />
                  <span>{t.statuses.paused}</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingArt(null)}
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
