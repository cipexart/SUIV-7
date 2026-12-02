import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Info,
  Layers,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  computeLotStats,
  computeProjectKPIs,
  computeSCurveData,
  getArticleProgressPct,
  getArticlesAsOfDate,
  getArticleStatus,
} from '../lib/calculations';
import {
  diffDaysISO,
  formatCurrencyDH,
  formatDateDMY,
  formatMoroccanNumber,
  formatPercent,
  getTodayISO,
} from '../lib/formatters';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { StatusBadge } from '../components/StatusBadge';

function getEndOfLastMonthISO(): string {
  const now = new Date();
  const lastDayPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
  const y = lastDayPrevMonth.getFullYear();
  const m = String(lastDayPrevMonth.getMonth() + 1).padStart(2, '0');
  const d = String(lastDayPrevMonth.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DashboardPage: React.FC = () => {
  const { state, situationDate, setSituationDate, setActiveTab, navigateToTarget } = useProject();
  const { lang, t } = useI18n();
  const today = getTodayISO();
  const endOfLastMonth = useMemo(() => getEndOfLastMonthISO(), []);
  const delayThresholdPct = state.settings.delayThresholdPct ?? 10;

  const effectiveArticles = useMemo(
    () => getArticlesAsOfDate(state.articles, state.attachements, situationDate),
    [state.articles, state.attachements, situationDate]
  );

  const kpis = useMemo(
    () => computeProjectKPIs(state, situationDate),
    [state, situationDate]
  );

  const lotStats = useMemo(
    () => computeLotStats(state.lots, effectiveArticles, situationDate, delayThresholdPct),
    [state.lots, effectiveArticles, situationDate, delayThresholdPct]
  );

  const sCurveData = useMemo(
    () => computeSCurveData(state, situationDate),
    [state, situationDate]
  );

  // Exact SPI thresholds: >= 0.95 Green, 0.85–0.95 Orange, < 0.85 Red
  const spiStatus =
    kpis.spi >= 0.95
      ? {
          label: t.dashboard.spiAhead,
          color: 'text-emerald-700 dark:text-emerald-300',
          valueColor: 'text-emerald-700 dark:text-emerald-400',
          bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70',
        }
      : kpis.spi >= 0.85
      ? {
          label: t.dashboard.spiOnTrack,
          color: 'text-orange-700 dark:text-orange-300',
          valueColor: 'text-orange-600 dark:text-orange-400',
          bg: 'bg-orange-50 dark:bg-orange-950/60 border-orange-200 dark:border-orange-800/70',
        }
      : {
          label: t.dashboard.spiBehind,
          color: 'text-red-700 dark:text-red-300',
          valueColor: 'text-red-600 dark:text-red-400',
          bg: 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70',
        };

  const lotBarData = useMemo(
    () =>
      lotStats.map((ls) => ({
        name: ls.lot.code,
        fullName: lang === 'ar' ? ls.lot.nameAr : ls.lot.nameFr,
        progress: Number(ls.progressPct.toFixed(1)),
        color: ls.lot.color,
      })),
    [lotStats, lang]
  );

  const budgetPieData = useMemo(
    () =>
      lotStats.map((ls) => ({
        name: `${ls.lot.code} · ${lang === 'ar' ? ls.lot.nameAr : ls.lot.nameFr}`,
        value: ls.officialTotalHT,
        color: ls.lot.color,
      })),
    [lotStats, lang]
  );

  // Works active at situationDate
  const thisWeekWorks = useMemo(() => {
    return effectiveArticles
      .filter(
        (a) =>
          a.plannedStart <= situationDate &&
          a.plannedEnd >= situationDate &&
          getArticleProgressPct(a) < 100
      )
      .slice(0, 6);
  }, [effectiveArticles, situationDate]);

  // Delayed articles at situationDate
  const delayedArticles = useMemo(() => {
    return effectiveArticles
      .filter((a) => getArticleStatus(a, situationDate, delayThresholdPct) === 'delayed')
      .slice(0, 6);
  }, [effectiveArticles, situationDate, delayThresholdPct]);

  // Recent timeline up to situationDate
  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      date: string;
      title: string;
      subtitle: string;
      tab: 'journal' | 'attachements' | 'essais' | 'nc';
    }[] = [];
    state.attachements.slice(-3).forEach((a) => {
      items.push({
        id: `att-${a.id}`,
        date: a.date,
        title: `${a.number} (${(t.statuses as Record<string, string>)[a.status]})`,
        subtitle: a.notes || `${a.lines.length} ${t.app.linesLabel}`,
        tab: 'attachements',
      });
    });
    state.journal.slice(0, 3).forEach((j) => {
      items.push({
        id: `j-${j.id}`,
        date: j.date,
        title: t.nav.journal,
        subtitle: j.worksSummary,
        tab: 'journal',
      });
    });
    state.labTests.slice(0, 2).forEach((lt) => {
      items.push({
        id: `lt-${lt.id}`,
        date: lt.date,
        title: lang === 'ar' ? lt.titleAr : lt.titleFr,
        subtitle: lt.measuredValue,
        tab: 'essais',
      });
    });
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [state.attachements, state.journal, state.labTests, lang, t]);

  // Mini-Gantt span for the 6 Lots
  const miniGanttLots = useMemo(() => {
    const totalDays = Math.max(1, kpis.totalContractDays);
    return lotStats.map((ls) => {
      const leftPct = Math.max(
        0,
        Math.min(100, (diffDaysISO(kpis.commencementDate, ls.plannedStart) / totalDays) * 100)
      );
      const widthPct = Math.max(
        4,
        Math.min(100 - leftPct, (diffDaysISO(ls.plannedStart, ls.plannedEnd) / totalDays) * 100)
      );
      return {
        ...ls,
        leftPct,
        widthPct,
      };
    });
  }, [lotStats, kpis]);

  const situationLinePct = Math.max(
    0,
    Math.min(100, (kpis.elapsedDays / Math.max(1, kpis.totalContractDays)) * 100)
  );

  const isHistorical = situationDate !== today;

  const forecastBadge = useMemo(() => {
    if (kpis.forecastVarianceDays === null) return null;
    if (kpis.forecastVarianceDays > 0) {
      return {
        text: `+${formatMoroccanNumber(kpis.forecastVarianceDays, 0)} ${t.dashboard.daysLate}`,
        cls: 'bg-red-500/20 text-red-100 border-red-300/40',
      };
    }
    if (kpis.forecastVarianceDays < 0) {
      return {
        text: `-${formatMoroccanNumber(Math.abs(kpis.forecastVarianceDays), 0)} ${t.dashboard.daysAhead}`,
        cls: 'bg-emerald-500/20 text-emerald-100 border-emerald-300/40',
      };
    }
    return {
      text: t.dashboard.onSchedule,
      cls: 'bg-emerald-500/20 text-emerald-100 border-emerald-300/40',
    };
  }, [kpis.forecastVarianceDays, t]);

  return (
    <div className="space-y-5 animate-page-in">
      {/* Situation Date Control Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
            <Calendar className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <span>{t.dashboard.situationAsOf}:</span>
          </span>
          <input
            type="date"
            value={situationDate}
            onChange={(e) => setSituationDate(e.target.value || today)}
            aria-label={t.dashboard.situationAsOf}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num font-semibold text-xs outline-none focus:border-sky-500"
          />
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSituationDate(today)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                situationDate === today
                  ? 'bg-[#0f2942] text-white border-[#0f2942] dark:bg-orange-600 dark:border-orange-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.app.today}
            </button>
            <button
              type="button"
              onClick={() => setSituationDate(endOfLastMonth)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                situationDate === endOfLastMonth
                  ? 'bg-[#0f2942] text-white border-[#0f2942] dark:bg-orange-600 dark:border-orange-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.dashboard.endOfLastMonth}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {isHistorical && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 font-semibold font-mono-num">
              <span>
                {t.dashboard.historicalNotice} {formatDateDMY(situationDate)}
              </span>
            </span>
          )}
          <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
            {kpis.totalArticlesCount} {t.dashboard.articlesUnit} · {kpis.mainPrixCount}{' '}
            {t.dashboard.prixUnit}
          </span>
        </div>
      </section>

      {/* Project Contract Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-[#0f2942] via-[#133658] to-[#1a4973] text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-2 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200">
              <span className="font-semibold text-orange-300">{state.settings.marcheNo}</span>
              <span aria-hidden="true">·</span>
              <span>{state.settings.aoRef}</span>
              <span aria-hidden="true">·</span>
              <span>{state.settings.maitreOuvrage}</span>
            </div>
            <h2 className="text-base sm:text-xl font-bold leading-snug text-white">
              {state.settings.projectName}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-100 pt-1">
              <span>
                {t.dashboard.osLabel}:{' '}
                <strong className="font-mono-num text-white">
                  {formatDateDMY(state.settings.osDate)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.dashboard.commencementLabel}:{' '}
                <strong className="font-mono-num text-white">
                  {formatDateDMY(kpis.commencementDate)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.dashboard.endLabel}:{' '}
                <strong className="font-mono-num text-white">
                  {formatDateDMY(kpis.contractualEndDate)}
                </strong>
              </span>

              {/* Fin prévue au rythme actuel right beside Fin contractuelle */}
              <button
                type="button"
                onClick={() =>
                  navigateToTarget({ type: 'filter', id: 'gantt-forecast', tab: 'gantt' })
                }
                className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 transition-colors text-start"
              >
                <span className="text-sky-100">{t.dashboard.forecastEndLabel}:</span>
                <strong className="font-mono-num text-white">
                  {kpis.forecastEndDate
                    ? formatDateDMY(kpis.forecastEndDate)
                    : t.dashboard.insufficientData}
                </strong>
                {forecastBadge && (
                  <span
                    className={`px-2 py-0.5 rounded-md border text-xs font-bold font-mono-num ${forecastBadge.cls}`}
                  >
                    {forecastBadge.text}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="xl:w-72 shrink-0 space-y-2 bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/15">
            <div className="flex items-center justify-between text-xs">
              <span className="text-sky-100">{t.dashboard.timeProgress}</span>
              <span className="font-mono-num font-bold text-white">
                {formatPercent(kpis.timeProgressPct, 1)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-orange-400 transition-all duration-700"
                style={{ width: `${Math.min(100, kpis.timeProgressPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-sky-100 font-mono-num">
              <span>
                {kpis.elapsedDays} / {kpis.totalContractDays} {t.app.days}
              </span>
              <span className="font-semibold text-orange-200">
                {kpis.remainingDays} {t.dashboard.daysRemaining}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Financial Progress (clickable -> Bordereau) */}
        <button
          type="button"
          onClick={() =>
            navigateToTarget({
              type: 'filter',
              id: 'bordereau-all',
              tab: 'bordereau',
              statusFilter: 'all',
            })
          }
          className="text-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-sky-700 dark:group-hover:text-sky-300">
              {t.dashboard.financialProgress}
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-num">
            <AnimatedCounter value={kpis.financialProgressPct} formatter={(v) => formatPercent(v, 2)} />
          </div>
          <div className="space-y-1.5 w-full">
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-700"
                style={{ width: `${Math.min(100, kpis.financialProgressPct)}%` }}
              />
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono-num">
              {formatCurrencyDH(kpis.totalOfficialHT)}
            </div>
          </div>
        </button>

        {/* KPI 2: Realized / Remaining HT (clickable -> Validated Attachements) */}
        <button
          type="button"
          onClick={() =>
            navigateToTarget({
              type: 'filter',
              id: 'att-valide',
              tab: 'attachements',
              attachementStatus: 'valide',
            })
          }
          className="text-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-sky-700 dark:group-hover:text-sky-300">
              {t.dashboard.realizedHT}
            </span>
            <Layers className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-num">
            <AnimatedCounter value={kpis.totalRealizedHT} formatter={(v) => formatCurrencyDH(v, 0)} />
          </div>
          <div className="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between w-full pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <span>{t.dashboard.remainingHT}</span>
            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
              {formatCurrencyDH(kpis.totalRemainingHT, 0)}
            </span>
          </div>
        </button>

        {/* KPI 3: SPI = % Actual / % Planned (with Réel X% / Prévu Y%, formula Tooltip, exact thresholds) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToTarget({ type: 'filter', id: 'gantt-spi', tab: 'gantt' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigateToTarget({ type: 'filter', id: 'gantt-spi', tab: 'gantt' });
            }
          }}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                {t.dashboard.spiLabel}
              </span>
              <span
                className="relative group/tip inline-flex items-center"
                onClick={(e) => e.stopPropagation()}
                title={t.dashboard.spiFormulaTooltip}
              >
                <Info className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                <span className="pointer-events-none opacity-0 group-hover/tip:opacity-100 transition-opacity absolute bottom-full start-0 mb-2 w-64 p-2.5 rounded-xl bg-slate-900 text-white text-xs leading-relaxed shadow-xl z-40 border border-slate-700">
                  {t.dashboard.spiFormulaTooltip}
                  <span className="block mt-1 font-mono-num text-orange-300">
                    {formatPercent(kpis.financialProgressPct, 2)} ÷{' '}
                    {formatPercent(kpis.plannedProgressAtTodayPct, 2)} ={' '}
                    {formatMoroccanNumber(kpis.spi, 2)}
                  </span>
                </span>
              </span>
            </div>
            <CalendarClock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </div>

          <div className="flex flex-wrap items-baseline gap-2">
            <span className={`text-2xl font-bold font-mono-num ${spiStatus.valueColor}`}>
              <AnimatedCounter value={kpis.spi} formatter={(v) => formatMoroccanNumber(v, 2)} />
            </span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${spiStatus.bg} ${spiStatus.color}`}>
              {spiStatus.label}
            </span>
          </div>

          <div className="text-xs font-semibold font-mono-num text-slate-800 dark:text-slate-100">
            {t.dashboard.spiRealLabel} {formatPercent(kpis.financialProgressPct, 1)} /{' '}
            {t.dashboard.spiPlannedLabel} {formatPercent(kpis.plannedProgressAtTodayPct, 1)}
          </div>

          <div className="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <span>{t.dashboard.daysRemaining}</span>
            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
              {kpis.remainingDays} {t.app.days} ({formatPercent(kpis.timeProgressPct, 1)})
            </span>
          </div>
        </div>

        {/* KPI 4: Articles Breakdown (87 postes / 43 Prix) + clickable filters + NC + Attachements */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-all-from-card',
                  tab: 'bordereau',
                  statusFilter: 'all',
                })
              }
              className="text-start hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
            >
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.dashboard.articlesBreakdown}
              </div>
              <div className="text-xs font-bold font-mono-num text-slate-900 dark:text-slate-100 mt-0.5">
                {kpis.totalArticlesCount} {t.dashboard.articlesUnit}{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  ({kpis.mainPrixCount} {t.dashboard.prixUnit})
                </span>
              </div>
            </button>
            <ClipboardCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-not-started',
                  tab: 'bordereau',
                  statusFilter: 'not_started',
                })
              }
              className="rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 py-1.5 px-1 transition-colors"
            >
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                {kpis.notStartedCount}
              </div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                {t.statuses.not_started}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-in-progress',
                  tab: 'bordereau',
                  statusFilter: 'in_progress',
                })
              }
              className="rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-950/80 py-1.5 px-1 transition-colors"
            >
              <div className="text-sm font-bold text-sky-800 dark:text-sky-300 font-mono-num">
                {kpis.inProgressCount}
              </div>
              <div className="text-xs font-medium text-sky-800 dark:text-sky-300 truncate">
                {t.statuses.in_progress}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-completed',
                  tab: 'bordereau',
                  statusFilter: 'completed',
                })
              }
              className="rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 py-1.5 px-1 transition-colors"
            >
              <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300 font-mono-num">
                {kpis.completedCount}
              </div>
              <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 truncate">
                {t.statuses.completed}
              </div>
            </button>
          </div>

          {/* Delayed + To-start quick filter pills */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-delayed',
                  tab: 'bordereau',
                  statusFilter: 'delayed',
                })
              }
              className="rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-950/80 px-2 py-1 flex items-center justify-between text-xs font-semibold text-red-700 dark:text-red-300 transition-colors"
            >
              <span className="truncate">{t.statuses.delayed}</span>
              <span className="font-mono-num font-bold">{kpis.delayedCount}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'bordereau-to-start',
                  tab: 'bordereau',
                  statusFilter: 'to_start',
                })
              }
              className="rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-950/80 px-2 py-1 flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors"
            >
              <span className="truncate">{t.dashboard.toStartCount}</span>
              <span className="font-mono-num font-bold">{kpis.toStartCount}</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'nc-open',
                  tab: 'nc',
                  ncFilter: 'open',
                })
              }
              className="text-red-700 dark:text-red-400 font-semibold hover:underline"
            >
              {t.dashboard.openNC}: <strong className="font-mono-num">{kpis.openNCCount}</strong>
            </button>
            <button
              type="button"
              onClick={() =>
                navigateToTarget({
                  type: 'filter',
                  id: 'att-validated',
                  tab: 'attachements',
                  attachementStatus: 'valide',
                })
              }
              className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
            >
              {t.dashboard.validatedAtt}:{' '}
              <strong className="font-mono-num">{kpis.validatedAttachementsCount}</strong>
            </button>
          </div>
        </div>
      </section>

      {/* 6 Lot Cards with Radial Rings, Dual Progress Bar (Actual vs Planned Marker) & Dates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.dashboard.lotsOverview}
          </h3>
          <button
            type="button"
            onClick={() =>
              navigateToTarget({
                type: 'filter',
                id: 'bordereau-lots',
                tab: 'bordereau',
                statusFilter: 'all',
              })
            }
            className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            <span>{t.nav.bordereau}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lotStats.map((ls) => {
            const r = 24;
            const c = 2 * Math.PI * r;
            const pct = Math.min(100, Math.max(0, ls.progressPct));
            const plannedPct = Math.min(100, Math.max(0, ls.plannedPct));
            const offset = c - (pct / 100) * c;
            return (
              <div
                key={ls.lot.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  navigateToTarget({
                    type: 'lot',
                    id: ls.lot.id,
                    lotId: ls.lot.id,
                    tab: 'bordereau',
                    statusFilter: 'all',
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigateToTarget({
                      type: 'lot',
                      id: ls.lot.id,
                      lotId: ls.lot.id,
                      tab: 'bordereau',
                      statusFilter: 'all',
                    });
                  }
                }}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-sm transition-all space-y-3"
              >
                <div className="flex items-center gap-4">
                  {/* Radial Progress Ring */}
                  <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        stroke="currentColor"
                        strokeWidth="5"
                        fill="transparent"
                        className="text-slate-100 dark:text-slate-800"
                      />
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        stroke={ls.lot.color}
                        strokeWidth="5"
                        strokeLinecap="round"
                        fill="transparent"
                        strokeDasharray={c}
                        strokeDashoffset={offset}
                        className="transition-all duration-700"
                      />
                    </svg>
                    <span className="absolute text-xs font-bold font-mono-num text-slate-900 dark:text-slate-100">
                      {formatMoroccanNumber(pct, 0)}%
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {ls.lot.code}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {ls.isLateToStart && <StatusBadge status="to_start" />}
                        <StatusBadge status={ls.status} />
                      </div>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {lang === 'ar' ? ls.lot.nameAr : ls.lot.nameFr}
                    </div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono-num truncate">
                      {formatCurrencyDH(ls.realizedHT, 0)} / {formatCurrencyDH(ls.officialTotalHT, 0)}
                    </div>
                  </div>
                </div>

                {/* Dual Progress Bar (Actual vs Planned) with Vertical Planned Marker */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {t.dashboard.spiRealLabel}: {formatPercent(pct, 1)}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t.dashboard.plannedMarker}: {formatPercent(plannedPct, 1)}
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
                    {/* Planned subtle track */}
                    <div
                      className="absolute inset-y-0 start-0 rounded-full bg-slate-300/80 dark:bg-slate-600/80 transition-all duration-700"
                      style={{ width: `${plannedPct}%` }}
                    />
                    {/* Actual fill */}
                    <div
                      className="absolute inset-y-0 start-0 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: ls.lot.color }}
                    />
                    {/* Vertical Planned Marker Line */}
                    <div
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-900 dark:bg-white rounded-full z-10"
                      style={{ insetInlineStart: `${Math.min(99, plannedPct)}%` }}
                      title={`${t.dashboard.plannedMarker}: ${formatPercent(plannedPct, 1)}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 font-mono-num">
                    <span>
                      {formatDateDMY(ls.plannedStart)} → {formatDateDMY(ls.plannedEnd)}
                    </span>
                    <span>
                      {ls.articlesCount} {t.dashboard.articlesUnit}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Charts: S-Curve + Lot Progress Bar + Budget Split Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* S-Curve */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.sCurveTitle}
          </h3>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sCurveData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="plannedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#64748b" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} stroke="#94a3b8" />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  stroke="#94a3b8"
                  width={46}
                />
                <Tooltip
                  formatter={(value) => [`${formatMoroccanNumber(Number(value), 1)} %`]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="plannedPct"
                  name={t.dashboard.plannedCurve}
                  stroke="#64748b"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#plannedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="actualPct"
                  name={t.dashboard.actualCurve}
                  stroke="#16a34a"
                  strokeWidth={2.5}
                  fill="url(#actualGrad)"
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar chart Lot progress */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.lotProgressChart}
          </h3>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lotBarData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} stroke="#94a3b8" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} stroke="#94a3b8" />
                <Tooltip
                  formatter={(value) => [`${formatMoroccanNumber(Number(value), 1)} %`]}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="progress" radius={[6, 6, 0, 0]}>
                  {lotBarData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut budget split */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.budgetSplitChart}
          </h3>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={budgetPieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {budgetPieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatCurrencyDH(Number(value), 0)]}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Mini-Gantt of the 6 Lots */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.dashboard.miniGanttTitle}
          </h3>
          <button
            type="button"
            onClick={() => setActiveTab('gantt')}
            className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            <span>{t.nav.gantt}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-2.5" dir="ltr">
          {/* Month axis */}
          <div className="grid grid-cols-12 gap-2 items-center text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-300">
            <div className="col-span-4 sm:col-span-3">{lang === 'ar' ? 'الشطر' : 'Lot'}</div>
            <div className="col-span-8 sm:col-span-9 flex justify-between px-1">
              <span>M1</span>
              <span>M4</span>
              <span>M8</span>
              <span>M12</span>
              <span>M16</span>
            </div>
          </div>

          <div className="relative space-y-2">
            {miniGanttLots.map((mg) => (
              <div
                key={mg.lot.id}
                onClick={() => setActiveTab('gantt')}
                className="grid grid-cols-12 gap-2 items-center cursor-pointer group"
              >
                <div className="col-span-4 sm:col-span-3 text-xs font-medium text-slate-800 dark:text-slate-200 truncate group-hover:text-sky-600">
                  {mg.lot.code} · {lang === 'ar' ? mg.lot.nameAr : mg.lot.nameFr}
                </div>
                <div className="col-span-8 sm:col-span-9 relative h-6 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                  {/* Planned range */}
                  <div
                    className="absolute top-1 bottom-1 rounded-md opacity-30"
                    style={{
                      left: `${mg.leftPct}%`,
                      width: `${mg.widthPct}%`,
                      backgroundColor: mg.lot.color,
                    }}
                  />
                  {/* Realized fill inside planned range */}
                  <div
                    className="absolute top-1.5 bottom-1.5 rounded-sm transition-all duration-700"
                    style={{
                      left: `${mg.leftPct}%`,
                      width: `${(mg.widthPct * Math.min(100, mg.progressPct)) / 100}%`,
                      backgroundColor: mg.lot.color,
                    }}
                  />
                  {/* Situation marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-red-500/80"
                    style={{ left: `${situationLinePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom 3 Operational Panels: This Week, Delayed Alerts, Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* This week's works */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.dashboard.thisWeekWorks}
            </h3>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          {thisWeekWorks.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 py-4 text-center">
              {t.dashboard.noThisWeek}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {thisWeekWorks.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() =>
                    navigateToTarget({ type: 'article', id: art.id, tab: 'gantt' })
                  }
                  className="w-full text-start py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {art.prixNo} · {lang === 'ar' ? art.designationAr : art.designationFr}
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 font-mono-num">
                      {formatDateDMY(art.plannedStart)} → {formatDateDMY(art.plannedEnd)}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono-num text-sky-700 dark:text-sky-400 shrink-0">
                    {formatPercent(getArticleProgressPct(art), 0)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Delayed Alerts */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.dashboard.delayedAlerts}
            </h3>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          {delayedArticles.length === 0 ? (
            <div className="py-4 text-center text-xs text-emerald-700 dark:text-emerald-400 flex flex-col items-center gap-1">
              <CheckCircle2 className="h-5 w-5" />
              <span>{t.dashboard.noDelayed}</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {delayedArticles.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() =>
                    navigateToTarget({
                      type: 'article',
                      id: art.id,
                      tab: 'bordereau',
                      statusFilter: 'delayed',
                    })
                  }
                  className="w-full text-start py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {art.prixNo} · {lang === 'ar' ? art.designationAr : art.designationFr}
                    </div>
                    <div className="text-xs text-red-700 dark:text-red-400 font-mono-num font-medium">
                      {t.statuses.delayed} · {formatDateDMY(art.plannedEnd)}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono-num text-red-700 dark:text-red-400 shrink-0">
                    {formatPercent(getArticleProgressPct(art), 0)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Timeline */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.dashboard.recentActivity}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.tab)}
                className="w-full text-start py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-num shrink-0">
                    {formatDateDMY(item.date)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mt-0.5">
                  {item.subtitle}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
