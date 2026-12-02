import React, { useMemo, useState } from 'react';
import {
  FileText,
  LayoutTemplate,
  Printer,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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
} from '../lib/calculations';
import {
  addDaysISO,
  formatCurrencyDH,
  formatDateDMY,
  formatMoroccanNumber,
  formatPercent,
  getTodayISO,
} from '../lib/formatters';

type MarginPreset = 'normal' | 'formal';

export const RapportsPage: React.FC = () => {
  const { state } = useProject();
  const { lang, t, isRTL } = useI18n();

  const [reportType, setReportType] = useState<'weekly' | 'monthly'>('monthly');
  const [referenceDate, setReferenceDate] = useState<string>(() => getTodayISO());
  const [printLayout, setPrintLayout] = useState<boolean>(false);
  const [marginPreset, setMarginPreset] = useState<MarginPreset>('formal');
  const [includePhotos, setIncludePhotos] = useState<boolean>(true);
  const [includeSignatures, setIncludeSignatures] = useState<boolean>(true);

  const periodStart =
    reportType === 'weekly'
      ? addDaysISO(referenceDate, -7)
      : addDaysISO(referenceDate, -30);
  const nextHorizon =
    reportType === 'weekly'
      ? addDaysISO(referenceDate, 7)
      : addDaysISO(referenceDate, 30);

  const delayThresholdPct = state.settings.delayThresholdPct ?? 10;

  const effectiveArticles = useMemo(
    () => getArticlesAsOfDate(state.articles, state.attachements, referenceDate),
    [state.articles, state.attachements, referenceDate]
  );

  const kpis = useMemo(
    () => computeProjectKPIs(state, referenceDate),
    [state, referenceDate]
  );
  const lotStats = useMemo(
    () => computeLotStats(state.lots, effectiveArticles, referenceDate, delayThresholdPct),
    [state.lots, effectiveArticles, referenceDate, delayThresholdPct]
  );
  const sCurve = useMemo(
    () => computeSCurveData(state, referenceDate),
    [state, referenceDate]
  );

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

  const activeWorks = useMemo(
    () =>
      effectiveArticles
        .filter((a) => a.qtyRealized > 0)
        .sort((a, b) => getArticleProgressPct(b) - getArticleProgressPct(a))
        .slice(0, 12),
    [effectiveArticles]
  );

  const upcomingWorks = useMemo(
    () =>
      effectiveArticles
        .filter(
          (a) =>
            a.plannedStart <= nextHorizon &&
            a.plannedEnd >= referenceDate &&
            getArticleProgressPct(a) < 100
        )
        .slice(0, 8),
    [effectiveArticles, nextHorizon, referenceDate]
  );

  const galleryPhotos = useMemo(() => {
    const photos: { url: string; caption: string; date: string }[] = [];
    state.journal.forEach((j) =>
      j.photos.forEach((p) =>
        photos.push({ url: p.dataUrl, caption: p.caption, date: j.date })
      )
    );
    state.nonConformities.forEach((n) => {
      if (n.photoDataUrl) {
        photos.push({ url: n.photoDataUrl, caption: n.title, date: n.openedDate });
      }
    });
    return photos;
  }, [state.journal, state.nonConformities]);

  const marginClass =
    marginPreset === 'formal' ? 'print-sheet-formal' : 'print-sheet-normal';

  const renderSCurveChart = (fixedSize: boolean) => {
    const chartContent = (
      <AreaChart
        width={fixedSize ? 326 : undefined}
        height={fixedSize ? 200 : undefined}
        data={sCurve}
        margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} />
        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#334155' }} />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 12, fill: '#334155' }}
          tickFormatter={(v) => `${v}%`}
          width={42}
        />
        {!fixedSize && <Tooltip />}
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area
          type="monotone"
          dataKey="plannedPct"
          name={t.dashboard.plannedCurve}
          stroke="#64748b"
          strokeDasharray="4 4"
          fill="#64748b"
          fillOpacity={0.12}
          isAnimationActive={!fixedSize}
        />
        <Area
          type="monotone"
          dataKey="actualPct"
          name={t.dashboard.actualCurve}
          stroke="#16a34a"
          strokeWidth={2}
          fill="#16a34a"
          fillOpacity={0.2}
          connectNulls={false}
          isAnimationActive={!fixedSize}
        />
      </AreaChart>
    );

    if (fixedSize) {
      return (
        <div className="print-chart-box flex justify-center" dir="ltr">
          {chartContent}
        </div>
      );
    }

    return (
      <div className="h-56 w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          {chartContent}
        </ResponsiveContainer>
      </div>
    );
  };

  const renderLotBarChart = (fixedSize: boolean) => {
    const chartContent = (
      <BarChart
        width={fixedSize ? 326 : undefined}
        height={fixedSize ? 200 : undefined}
        data={lotBarData}
        margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 12, fill: '#334155' }}
          tickFormatter={(v) => `${v}%`}
          width={42}
        />
        {!fixedSize && (
          <Tooltip
            formatter={(value: unknown) => [`${formatMoroccanNumber(Number(value), 1)}%`, t.bordereau.pctRealized]}
          />
        )}
        <Bar
          dataKey="progress"
          name={t.bordereau.pctRealized}
          radius={[4, 4, 0, 0]}
          maxBarSize={36}
          isAnimationActive={!fixedSize}
        >
          {lotBarData.map((entry, idx) => (
            <Cell key={idx} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    );

    if (fixedSize) {
      return (
        <div className="print-chart-box flex justify-center" dir="ltr">
          {chartContent}
        </div>
      );
    }

    return (
      <div className="h-56 w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          {chartContent}
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-page-in">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          {/* Period Type */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setReportType('weekly')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                reportType === 'weekly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.rapports.weekly}
            </button>
            <button
              type="button"
              onClick={() => setReportType('monthly')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                reportType === 'monthly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.rapports.monthly}
            </button>
          </div>

          {/* Reference Date */}
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{t.rapports.referenceDate}:</span>
            <input
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value || getTodayISO())}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num text-xs"
            />
          </label>
        </div>

        {/* Print Layout Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPrintLayout((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors ${
              printLayout
                ? 'bg-orange-600 text-white border-orange-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {printLayout ? (
              <>
                <FileText className="h-3.5 w-3.5" />
                <span>{t.rapports.standardView}</span>
              </>
            ) : (
              <>
                <LayoutTemplate className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                <span>{t.rapports.printLayout}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#173a5c] transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{t.app.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Print Layout Options Bar (shown when Print Layout is active) */}
      {printLayout && (
        <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {t.rapports.marginsLabel} ({isRTL ? 'RTL' : 'LTR'}):
            </span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMarginPreset('normal')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  marginPreset === 'normal'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.rapports.marginNormal}
              </button>
              <button
                type="button"
                onClick={() => setMarginPreset('formal')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  marginPreset === 'formal'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.rapports.marginFormal}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includePhotos}
                onChange={(e) => setIncludePhotos(e.target.checked)}
              />
              <span>{t.rapports.includePhotos}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeSignatures}
                onChange={(e) => setIncludeSignatures(e.target.checked)}
              />
              <span>{t.rapports.includeSignatures}</span>
            </label>
          </div>
        </div>
      )}

      {/* Printable Report Wrapper */}
      <div
        className={
          printLayout
            ? 'rounded-2xl bg-slate-200/75 dark:bg-slate-950/70 p-3 sm:p-6 overflow-x-auto print:bg-transparent print:p-0'
            : ''
        }
      >
        <article
          dir={isRTL ? 'rtl' : 'ltr'}
          className={`print-sheet space-y-6 transition-all ${
            printLayout
              ? `mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 border border-slate-300 shadow-xl rounded-sm ${marginClass}`
              : `rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 ${
                  marginPreset === 'formal' ? 'print-mode-formal' : 'print-mode-normal'
                }`
          }`}
        >
          {/* Report Header */}
          <header
            className={`border-b pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
              printLayout ? 'border-slate-300' : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-start gap-3">
              {state.settings.officeLogoDataUrl && (
                <img
                  src={state.settings.officeLogoDataUrl}
                  alt={state.settings.officeName}
                  className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              )}
              <div>
                <div className="text-xs font-bold text-orange-600">
                  {state.settings.officeName} · {state.settings.marcheNo} · {state.settings.aoRef}
                </div>
                <h2
                  className={`text-xl font-bold mt-1 ${
                    printLayout ? 'text-slate-900' : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {reportType === 'weekly' ? t.rapports.weekly : t.rapports.monthly}
                </h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
                  {state.settings.projectName}
                </p>
              </div>
            </div>
            <div
              className={`text-xs font-mono-num space-y-1 sm:text-end shrink-0 ${
                printLayout ? 'text-slate-700' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <div className="font-bold">
                {t.rapports.periodRange}: {formatDateDMY(periodStart)} →{' '}
                {formatDateDMY(referenceDate)}
              </div>
              <div>{state.settings.maitreOuvrage}</div>
              <div>{state.settings.entreprise}</div>
              <div className="text-xs text-slate-700 dark:text-slate-300">
                {t.dashboard.osLabel}: {formatDateDMY(state.settings.osDate)} ·{' '}
                {t.dashboard.endLabel}: {formatDateDMY(kpis.contractualEndDate)}
              </div>
            </div>
          </header>

          {/* KPI Summary */}
          <section className="space-y-3 print-avoid-break">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className={`text-sm font-bold ${
                  printLayout ? 'text-slate-900' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {t.rapports.kpiSummary}
              </h3>
              <span className="text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                {kpis.totalArticlesCount} {t.dashboard.articlesUnit} ({kpis.mainPrixCount}{' '}
                {t.dashboard.prixUnit})
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div
                className={`rounded-xl border p-3 ${
                  printLayout ? 'border-slate-300 bg-slate-50/70' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-slate-600 dark:text-slate-300">{t.dashboard.financialProgress}</div>
                <div className="text-lg font-bold font-mono-num mt-1 text-emerald-700">
                  {formatPercent(kpis.financialProgressPct, 2)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  printLayout ? 'border-slate-300 bg-slate-50/70' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-slate-600 dark:text-slate-300">{t.dashboard.timeProgress}</div>
                <div className="text-lg font-bold font-mono-num mt-1 text-slate-900 dark:text-slate-100">
                  {formatPercent(kpis.timeProgressPct, 1)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  printLayout ? 'border-slate-300 bg-slate-50/70' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-slate-600 dark:text-slate-300">{t.dashboard.realizedHT}</div>
                <div className="text-base font-bold font-mono-num mt-1 text-slate-900 dark:text-slate-100">
                  {formatCurrencyDH(kpis.totalRealizedHT, 0)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  printLayout ? 'border-slate-300 bg-slate-50/70' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-slate-600 dark:text-slate-300">{t.dashboard.spiLabel}</div>
                <div
                  className={`text-lg font-bold font-mono-num mt-1 ${
                    kpis.spi >= 0.95
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : kpis.spi >= 0.85
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {formatMoroccanNumber(kpis.spi, 2)}
                </div>
                <div className="text-xs font-mono-num text-slate-700 dark:text-slate-300 mt-0.5">
                  {t.dashboard.spiRealLabel} {formatPercent(kpis.financialProgressPct, 1)} /{' '}
                  {t.dashboard.spiPlannedLabel} {formatPercent(kpis.plannedProgressAtTodayPct, 1)}
                </div>
              </div>
            </div>
          </section>

          {/* Lot summary table */}
          <section className="print-avoid-break">
            <h3 className="text-sm font-bold mb-2.5">{t.dashboard.lotsOverview}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr
                    className={`border-b text-slate-500 ${
                      printLayout ? 'border-slate-300 bg-slate-50' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <th className="py-2 px-2 text-start">Lot</th>
                    <th className="py-2 px-2 text-end">{t.bordereau.amountMarket}</th>
                    <th className="py-2 px-2 text-end">{t.bordereau.amountRealized}</th>
                    <th className="py-2 px-2 text-end">{t.bordereau.pctRealized}</th>
                    <th className="py-2 px-2 text-start">{t.app.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {lotStats.map((ls) => (
                    <tr
                      key={ls.lot.id}
                      className={`border-b ${
                        printLayout ? 'border-slate-200' : 'border-slate-100 dark:border-slate-800/70'
                      }`}
                    >
                      <td className="py-2 px-2 font-medium">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: ls.lot.color }}
                          />
                          <span>
                            {ls.lot.code} · {lang === 'ar' ? ls.lot.nameAr : ls.lot.nameFr}
                          </span>
                        </span>
                      </td>
                      <td className="py-2 px-2 text-end font-mono-num">
                        {formatCurrencyDH(ls.officialTotalHT, 0)}
                      </td>
                      <td className="py-2 px-2 text-end font-mono-num text-emerald-700 font-semibold">
                        {formatCurrencyDH(ls.realizedHT, 0)}
                      </td>
                      <td className="py-2 px-2 text-end font-mono-num font-bold">
                        {formatPercent(ls.progressPct, 1)}
                      </td>
                      <td className="py-2 px-2 text-start text-xs text-slate-700 dark:text-slate-300">
                        <span>{(t.statuses as Record<string, string>)[ls.status]}</span>
                        {ls.isLateToStart && (
                          <span className="ms-1.5 inline-block px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 text-xs font-semibold">
                            {t.statuses.to_start}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Charts: S-Curve + Lot Progress Bar Chart (calibrated for both screen & A4 print) */}
          <section className="print-avoid-break space-y-3">
            {printLayout ? (
              <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-3">
                  <h3 className="text-xs font-bold mb-2 text-slate-900">
                    {t.dashboard.sCurveTitle}
                  </h3>
                  {renderSCurveChart(true)}
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <h3 className="text-xs font-bold mb-2 text-slate-900">
                    {t.rapports.lotBarTitle}
                  </h3>
                  {renderLotBarChart(true)}
                </div>
              </div>
            ) : (
              <>
                {/* Interactive responsive charts on screen */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 print:hidden">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                    <h3 className="text-sm font-bold mb-3">{t.dashboard.sCurveTitle}</h3>
                    {renderSCurveChart(false)}
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                    <h3 className="text-sm font-bold mb-3">{t.rapports.lotBarTitle}</h3>
                    {renderLotBarChart(false)}
                  </div>
                </div>

                {/* Fixed-dimension A4 scaled charts when printing directly from standard view */}
                <div className="hidden print:grid print:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-300 p-3">
                    <h3 className="text-xs font-bold mb-2 text-slate-900">
                      {t.dashboard.sCurveTitle}
                    </h3>
                    {renderSCurveChart(true)}
                  </div>
                  <div className="rounded-xl border border-slate-300 p-3">
                    <h3 className="text-xs font-bold mb-2 text-slate-900">
                      {t.rapports.lotBarTitle}
                    </h3>
                    {renderLotBarChart(true)}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Works completed */}
          <section className="space-y-2 print-avoid-break">
            <h3 className="text-sm font-bold">{t.rapports.worksCompleted}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {activeWorks.map((a) => (
                <div
                  key={a.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl ${
                    printLayout
                      ? 'bg-slate-50 border border-slate-200'
                      : 'bg-slate-50 dark:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate">
                    <strong className="font-mono-num">{a.prixNo}</strong> ·{' '}
                    {lang === 'ar' ? a.designationAr : a.designationFr}
                  </span>
                  <span className="font-mono-num font-bold text-emerald-700 shrink-0">
                    {formatPercent(getArticleProgressPct(a), 1)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Issues & Next Plan */}
          <section className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5 print-avoid-break">
            <div className="space-y-2">
              <h3 className="text-sm font-bold">{t.rapports.issuesAndNC}</h3>
              <ul
                className={`space-y-1.5 text-xs ${
                  printLayout ? 'text-slate-700' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {state.nonConformities
                  .filter((n) => n.status !== 'levee')
                  .map((n) => (
                    <li
                      key={n.id}
                      className={`p-2.5 rounded-xl ${
                        printLayout
                          ? 'bg-red-50/70 border border-red-200'
                          : 'bg-red-50/60 dark:bg-red-950/30'
                      }`}
                    >
                      <strong>{n.code}:</strong> {n.title} ({n.location})
                    </li>
                  ))}
                {state.journal
                  .filter((j) => j.issues && j.issues !== 'RAS.')
                  .slice(0, 3)
                  .map((j) => (
                    <li
                      key={j.id}
                      className={`p-2.5 rounded-xl ${
                        printLayout
                          ? 'bg-amber-50/70 border border-amber-200'
                          : 'bg-amber-50/60 dark:bg-amber-950/30'
                      }`}
                    >
                      <strong className="font-mono-num">{formatDateDMY(j.date)}:</strong> {j.issues}
                    </li>
                  ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold">{t.rapports.nextPlan}</h3>
              <ul
                className={`space-y-1.5 text-xs ${
                  printLayout ? 'text-slate-700' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {upcomingWorks.map((a) => (
                  <li
                    key={a.id}
                    className={`p-2.5 rounded-xl flex justify-between gap-2 ${
                      printLayout
                        ? 'bg-slate-50 border border-slate-200'
                        : 'bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <span className="truncate">
                      <strong>{a.prixNo}</strong> ·{' '}
                      {lang === 'ar' ? a.designationAr : a.designationFr}
                    </span>
                    <span className="font-mono-num text-slate-700 dark:text-slate-300 shrink-0">
                      {formatDateDMY(a.plannedEnd)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Photos if enabled */}
          {includePhotos && galleryPhotos.length > 0 && (
            <section className="space-y-2 print-avoid-break">
              <h3 className="text-sm font-bold">{t.rapports.photoGallery}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {galleryPhotos.map((p, idx) => (
                  <div key={idx} className="space-y-1">
                    <img
                      src={p.url}
                      alt={p.caption}
                      className="h-28 w-full object-cover rounded-xl border border-slate-200"
                    />
                    <div className="text-xs text-slate-700 dark:text-slate-300 truncate font-mono-num">
                      {formatDateDMY(p.date)} · {p.caption}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Formal Submission Visas & Signatures */}
          {includeSignatures && (
            <section
              className={`pt-4 border-t print-avoid-break space-y-4 ${
                printLayout ? 'border-slate-300' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-4 text-xs">
                <div
                  className={`rounded-xl border p-3.5 min-h-[104px] flex flex-col justify-between ${
                    printLayout ? 'border-slate-300' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="font-bold">{t.rapports.visaBet}</div>
                  <div className="text-xs text-slate-700">{state.settings.officeName}</div>
                  <div className="pt-6 text-xs text-slate-600 border-t border-dashed border-slate-200">
                    {t.rapports.signatureMention}
                  </div>
                </div>
                <div
                  className={`rounded-xl border p-3.5 min-h-[104px] flex flex-col justify-between ${
                    printLayout ? 'border-slate-300' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="font-bold">{t.rapports.visaEnt}</div>
                  <div className="text-xs text-slate-700">{state.settings.entreprise}</div>
                  <div className="pt-6 text-xs text-slate-600 border-t border-dashed border-slate-200">
                    {t.rapports.signatureMention}
                  </div>
                </div>
                <div
                  className={`rounded-xl border p-3.5 min-h-[104px] flex flex-col justify-between ${
                    printLayout ? 'border-slate-300' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="font-bold">{t.rapports.visaMo}</div>
                  <div className="text-xs text-slate-700">{state.settings.maitreOuvrage}</div>
                  <div className="pt-6 text-xs text-slate-600 border-t border-dashed border-slate-200">
                    {t.rapports.signatureMention}
                  </div>
                </div>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-2">
                <span>{t.rapports.printFooter}</span>
                <span className="font-mono-num text-slate-700">
                  {state.settings.marcheNo} · {formatDateDMY(referenceDate)}
                </span>
              </footer>
            </section>
          )}
        </article>
      </div>
    </div>
  );
};
