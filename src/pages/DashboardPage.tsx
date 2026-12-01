import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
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

export const DashboardPage: React.FC = () => {
  const { state, setActiveTab } = useProject();
  const { lang, t } = useI18n();
  const today = getTodayISO();

  const kpis = useMemo(() => computeProjectKPIs(state, today), [state, today]);
  const lotStats = useMemo(() => computeLotStats(state.lots, state.articles, today), [state, today]);
  const sCurveData = useMemo(() => computeSCurveData(state, today), [state, today]);

  const spiStatus =
    kpis.spi >= 1.02
      ? { label: t.dashboard.spiAhead, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60' }
      : kpis.spi >= 0.88
      ? { label: t.dashboard.spiOnTrack, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/60' }
      : { label: t.dashboard.spiBehind, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/60' };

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

  // Works active this week
  const thisWeekWorks = useMemo(() => {
    return state.articles
      .filter((a) => a.plannedStart <= today && a.plannedEnd >= today && getArticleProgressPct(a) < 100)
      .slice(0, 6);
  }, [state.articles, today]);

  // Delayed articles
  const delayedArticles = useMemo(() => {
    return state.articles.filter((a) => getArticleStatus(a, today) === 'delayed').slice(0, 6);
  }, [state.articles, today]);

  // Recent timeline
  const recentActivity = useMemo(() => {
    const items: { id: string; date: string; title: string; subtitle: string; tab: 'journal' | 'attachements' | 'essais' | 'nc' }[] = [];
    state.attachements.slice(-3).forEach((a) => {
      items.push({
        id: `att-${a.id}`,
        date: a.date,
        title: `${a.number} (${(t.statuses as Record<string, string>)[a.status]})`,
        subtitle: a.notes || `${a.lines.length} lignes`,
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
      const arts = state.articles.filter((a) => a.lotId === ls.lot.id);
      const minStart = arts.reduce(
        (min, a) => (a.plannedStart < min ? a.plannedStart : min),
        kpis.contractualEndDate
      );
      const maxEnd = arts.reduce(
        (max, a) => (a.plannedEnd > max ? a.plannedEnd : max),
        kpis.commencementDate
      );
      const leftPct = Math.max(
        0,
        Math.min(100, (diffDaysISO(kpis.commencementDate, minStart) / totalDays) * 100)
      );
      const widthPct = Math.max(
        4,
        Math.min(100 - leftPct, (diffDaysISO(minStart, maxEnd) / totalDays) * 100)
      );
      return {
        ...ls,
        leftPct,
        widthPct,
      };
    });
  }, [lotStats, state.articles, kpis]);

  const todayLinePct = Math.max(
    0,
    Math.min(100, (kpis.elapsedDays / Math.max(1, kpis.totalContractDays)) * 100)
  );

  return (
    <div className="space-y-6 animate-page-in">
      {/* Project Contract Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-[#0f2942] via-[#133658] to-[#1a4973] text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-4xl">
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200 pt-1">
              <span>
                {t.dashboard.osLabel}:{' '}
                <strong className="font-mono-num text-white">{formatDateDMY(state.settings.osDate)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.dashboard.commencementLabel}:{' '}
                <strong className="font-mono-num text-white">{formatDateDMY(kpis.commencementDate)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.dashboard.endLabel}:{' '}
                <strong className="font-mono-num text-white">{formatDateDMY(kpis.contractualEndDate)}</strong>
              </span>
            </div>
          </div>

          <div className="lg:w-72 shrink-0 space-y-2 bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/15">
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
            <div className="flex items-center justify-between text-[11px] text-sky-100 tabular-nums">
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

      {/* 7 Animated KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Financial Progress */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.financialProgress}
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-num">
            <AnimatedCounter value={kpis.financialProgressPct} formatter={(v) => formatPercent(v, 2)} />
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-700"
                style={{ width: `${Math.min(100, kpis.financialProgressPct)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
              {formatCurrencyDH(kpis.totalOfficialHT)}
            </div>
          </div>
        </div>

        {/* KPI 2: Realized / Remaining HT */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.realizedHT}
            </span>
            <Layers className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-num">
            <AnimatedCounter value={kpis.totalRealizedHT} formatter={(v) => formatCurrencyDH(v, 0)} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
            <span>{t.dashboard.remainingHT}</span>
            <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
              {formatCurrencyDH(kpis.totalRemainingHT, 0)}
            </span>
          </div>
        </div>

        {/* KPI 3: Time Progress & Days Remaining + SPI */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.spiLabel}
            </span>
            <CalendarClock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-num">
              <AnimatedCounter value={kpis.spi} formatter={(v) => formatMoroccanNumber(v, 2)} />
            </span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${spiStatus.bg} ${spiStatus.color}`}>
              {spiStatus.label}
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
            <span>{t.dashboard.daysRemaining}</span>
            <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
              {kpis.remainingDays} {t.app.days} ({formatPercent(kpis.timeProgressPct, 1)})
            </span>
          </div>
        </div>

        {/* KPI 4: Articles Breakdown + NC + Attachements */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.articlesBreakdown}
            </span>
            <ClipboardCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 py-1.5 px-1">
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200 font-mono-num">
                {kpis.notStartedCount}
              </div>
              <div className="text-[10px] text-slate-500 truncate">{t.statuses.not_started}</div>
            </div>
            <div className="rounded-lg bg-sky-50 dark:bg-sky-950/50 py-1.5 px-1">
              <div className="text-sm font-bold text-sky-700 dark:text-sky-400 font-mono-num">
                {kpis.inProgressCount + kpis.delayedCount}
              </div>
              <div className="text-[10px] text-sky-700 dark:text-sky-400 truncate">{t.statuses.in_progress}</div>
            </div>
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 py-1.5 px-1">
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 font-mono-num">
                {kpis.completedCount}
              </div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 truncate">{t.statuses.completed}</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setActiveTab('nc')}
              className="text-red-600 dark:text-red-400 font-medium hover:underline"
            >
              {t.dashboard.openNC}: <strong className="font-mono-num">{kpis.openNCCount}</strong>
            </button>
            <button
              onClick={() => setActiveTab('attachements')}
              className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
            >
              {t.dashboard.validatedAtt}: <strong className="font-mono-num">{kpis.validatedAttachementsCount}</strong>
            </button>
          </div>
        </div>
      </section>

      {/* 6 Lot Cards with Radial Rings */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.dashboard.lotsOverview}
          </h3>
          <button
            onClick={() => setActiveTab('bordereau')}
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
            const offset = c - (pct / 100) * c;
            return (
              <div
                key={ls.lot.id}
                onClick={() => setActiveTab('bordereau')}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex items-center gap-4"
              >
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {ls.lot.code}
                    </span>
                    <StatusBadge status={ls.status} />
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {lang === 'ar' ? ls.lot.nameAr : ls.lot.nameFr}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num truncate">
                    {formatCurrencyDH(ls.realizedHT, 0)} / {formatCurrencyDH(ls.officialTotalHT, 0)}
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
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11 }}
                  stroke="#94a3b8"
                  width={42}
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
              <BarChart data={lotBarData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="#94a3b8" />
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
                  contentStyle={{ borderRadius: '12px', fontSize: '11px' }}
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
            onClick={() => setActiveTab('gantt')}
            className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            <span>{t.nav.gantt}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-2.5" dir="ltr">
          {/* Month axis */}
          <div className="grid grid-cols-12 gap-2 items-center text-[10px] font-mono-num text-slate-400">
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
                <div className="col-span-4 sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-300 truncate group-hover:text-sky-600">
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
                  {/* Today marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-red-500/80"
                    style={{ left: `${todayLinePct}%` }}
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
            <p className="text-xs text-slate-500 py-4 text-center">{t.dashboard.noThisWeek}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {thisWeekWorks.map((art) => (
                <div key={art.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {art.prixNo} · {lang === 'ar' ? art.designationAr : art.designationFr}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {formatDateDMY(art.plannedStart)} → {formatDateDMY(art.plannedEnd)}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono-num text-sky-700 dark:text-sky-400 shrink-0">
                    {formatPercent(getArticleProgressPct(art), 0)}
                  </span>
                </div>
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
            <div className="py-4 text-center text-xs text-emerald-600 dark:text-emerald-400 flex flex-col items-center gap-1">
              <CheckCircle2 className="h-5 w-5" />
              <span>{t.dashboard.noDelayed}</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {delayedArticles.map((art) => (
                <button
                  key={art.id}
                  onClick={() => setActiveTab('gantt')}
                  className="w-full text-start py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {art.prixNo} · {lang === 'ar' ? art.designationAr : art.designationFr}
                    </div>
                    <div className="text-[11px] text-red-600 dark:text-red-400 font-mono-num">
                      {t.statuses.delayed} · {formatDateDMY(art.plannedEnd)}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono-num text-red-600 shrink-0">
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
                onClick={() => setActiveTab(item.tab)}
                className="w-full text-start py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono-num shrink-0">
                    {formatDateDMY(item.date)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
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
