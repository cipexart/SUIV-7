import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, Globe, Printer } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { DEFAULT_BET_LOGO_SVG, DEFAULT_MOA_LOGO_SVG } from '../data/journalDefaults';
import { getTranslations } from '../i18n/translations';
import { formatDateDMY, formatMoroccanNumber } from '../lib/formatters';
import { exportDailyReportToXlsx } from '../lib/exporters';
import { Article, JournalEntry, Language } from '../types/vrd';

interface DailyReportPrintViewProps {
  entries: JournalEntry[];
  isMonthlyBundle?: boolean;
  bundleMonthLabel?: string;
  onBack: () => void;
}

export const DailyReportPrintView: React.FC<DailyReportPrintViewProps> = ({
  entries,
  isMonthlyBundle = false,
  bundleMonthLabel,
  onBack,
}) => {
  const { state } = useProject();
  const { lang: uiLang, t: uiT, isRTL: uiIsRTL } = useI18n();

  const [reportLang, setReportLang] = useState<Language>(uiLang);
  const [marginPreset, setMarginPreset] = useState<'normal' | 'formal'>('normal');

  const rt = getTranslations(reportLang);
  const isReportRTL = reportLang === 'ar';

  const articleMap = useMemo(
    () => new Map<string, Article>(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const marginClass =
    marginPreset === 'formal' ? 'print-sheet-formal' : 'print-sheet-normal';

  const betLogo = state.settings.officeLogoDataUrl || DEFAULT_BET_LOGO_SVG;
  const moaLogo = state.settings.ownerLogoDataUrl || DEFAULT_MOA_LOGO_SVG;

  return (
    <div className="space-y-4 animate-page-in">
      {/* Toolbar (hidden on print) */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${uiIsRTL ? 'rotate-180' : ''}`} />
            <span>{uiT.journal.backToJournal}</span>
          </button>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {isMonthlyBundle
              ? `${uiT.journal.monthlyBundleTitle} (${bundleMonthLabel || ''}) — ${entries.length} rapports`
              : `${entries[0]?.reportNo || ''} · ${formatDateDMY(entries[0]?.date)}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Output Report Language Selector (FR / AR) */}
          <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <Globe className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300 ms-1.5" />
            <button
              type="button"
              onClick={() => setReportLang('fr')}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                reportLang === 'fr'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setReportLang('ar')}
              className={`px-2.5 py-1 rounded-lg font-bold ${
                reportLang === 'ar'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              AR
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setMarginPreset('normal')}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                marginPreset === 'normal'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {uiT.rapports.marginNormal}
            </button>
            <button
              type="button"
              onClick={() => setMarginPreset('formal')}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                marginPreset === 'formal'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {uiT.rapports.marginFormal}
            </button>
          </div>

          {!isMonthlyBundle && entries[0] && (
            <button
              type="button"
              onClick={() =>
                exportDailyReportToXlsx(entries[0], state.articles, state.settings, reportLang)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>{uiT.journal.exportReportExcel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#173a5c]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{uiT.journal.exportReportPdf}</span>
          </button>
        </div>
      </div>

      {/* A4 Sheet Wrapper */}
      <div className="rounded-2xl bg-slate-200/75 dark:bg-slate-950/70 p-3 sm:p-6 overflow-x-auto print:bg-transparent print:p-0 space-y-6">
        {entries.map((entry, idx) => {
          const totalStaff = (entry.staffLines || []).reduce(
            (s, r) => s + (Number(r.count) || 0),
            0
          );
          const totalEng = (entry.equipmentLines || []).reduce(
            (s, r) => s + (Number(r.count) || 0),
            0
          );
          const weatherLabel =
            (rt.journal as Record<string, unknown>)[entry.weather]?.toString() || entry.weather;
          const statusLabel =
            (rt.statuses as Record<string, string>)[entry.status] || entry.status;

          return (
            <article
              key={entry.id}
              dir={isReportRTL ? 'rtl' : 'ltr'}
              className={`print-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 border border-slate-300 shadow-xl rounded-sm space-y-4 text-xs ${marginClass} ${
                idx < entries.length - 1 ? 'break-after-page' : ''
              }`}
            >
              {/* Dual Logo Official Header */}
              <header className="border-2 border-[#0f2942] rounded-lg overflow-hidden">
                <div className="grid grid-cols-12 items-center bg-slate-50 px-3 py-2.5 border-b border-slate-300 gap-2">
                  <div className="col-span-3 flex items-center justify-start">
                    <img
                      src={betLogo}
                      alt={state.settings.officeName}
                      className="h-11 max-w-[120px] object-contain rounded"
                    />
                  </div>
                  <div className="col-span-6 text-center space-y-0.5">
                    <div className="text-sm font-extrabold tracking-wide text-[#0f2942]">
                      {rt.journal.reportTitle}
                    </div>
                    <div className="text-xs font-semibold text-orange-700 font-mono-num">
                      {entry.reportNo} · {formatDateDMY(entry.date)} · {statusLabel}
                    </div>
                  </div>
                  <div className="col-span-3 flex items-center justify-end">
                    <img
                      src={moaLogo}
                      alt={state.settings.maitreOuvrage}
                      className="h-11 max-w-[120px] object-contain rounded"
                    />
                  </div>
                </div>
                <div className="px-3 py-2 text-center text-xs font-semibold text-slate-800 bg-white">
                  {state.settings.marcheNo} – {state.settings.projectName}
                </div>
              </header>

              {/* General Info Grid */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                  {rt.journal.generalInfo.toUpperCase()}
                </div>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5 w-1/4">
                        {rt.journal.maitreOuvrage}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 w-1/4">
                        {entry.maitreOuvrage || state.settings.maitreOuvrage}
                      </td>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5 w-1/4">
                        {rt.journal.reportNo}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 w-1/4 font-mono-num font-bold">
                        {entry.reportNo}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5">
                        {rt.journal.betSuivi}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {entry.betSuivi || state.settings.betSuiviName || state.settings.officeName}
                      </td>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5">
                        {rt.app.date}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono-num font-semibold">
                        {formatDateDMY(entry.date)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5">
                        {rt.journal.entreprise}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                        {entry.entreprise || state.settings.entreprise}
                      </td>
                      <td className="border border-slate-300 bg-slate-50 font-bold px-2.5 py-1.5">
                        {rt.journal.weather} / {rt.journal.temperature}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono-num">
                        {weatherLabel}
                        {entry.temperatureC !== undefined ? ` · ${entry.temperatureC} °C` : ''}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>

              {/* 1. EFFECTIFS PRÉSENTS */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs flex items-center justify-between">
                  <span>{rt.journal.sectionStaff}</span>
                  <span className="text-orange-200 font-normal">{rt.journal.betReminder}</span>
                </div>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.journal.category}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.journal.entreprise}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-center w-20">
                        {rt.journal.effectifCount}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.app.notes}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entry.staffLines || []).map((st) => (
                      <tr key={st.id}>
                        <td className="border border-slate-300 px-2.5 py-1 font-medium">
                          {st.category}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1">{st.entreprise}</td>
                        <td className="border border-slate-300 px-2.5 py-1 text-center font-mono-num font-bold">
                          {st.count}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1">
                          {st.observation || '—'}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={2} className="border border-slate-300 px-2.5 py-1.5 text-end">
                        {rt.journal.totalRow}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono-num text-sm text-[#0f2942]">
                        {totalStaff}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-slate-700">
                        {rt.journal.betReminder}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>

              {/* 2. ENGINS ET MATÉRIEL */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                  {rt.journal.sectionEquipment}
                </div>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.journal.enginLabel}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.journal.entreprise}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-center w-20">
                        {rt.journal.nombreCount}
                      </th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-start">
                        {rt.app.notes}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entry.equipmentLines || []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="border border-slate-300 px-2.5 py-2 text-center">
                          —
                        </td>
                      </tr>
                    ) : (
                      (entry.equipmentLines || []).map((eq) => (
                        <tr key={eq.id}>
                          <td className="border border-slate-300 px-2.5 py-1 font-medium">
                            {eq.equipment}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1">{eq.entreprise}</td>
                          <td className="border border-slate-300 px-2.5 py-1 text-center font-mono-num font-bold">
                            {eq.count}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1">
                            {eq.observation || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={2} className="border border-slate-300 px-2.5 py-1.5 text-end">
                        {rt.journal.totalRow}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono-num text-sm text-[#0f2942]">
                        {totalEng}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5" />
                    </tr>
                  </tbody>
                </table>
              </section>

              {/* 3. TRAVAUX EXÉCUTÉS */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                  {rt.journal.sectionWorks}
                </div>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-slate-300 px-2 py-1.5 text-start w-16">
                        {rt.bordereau.prixNo}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.bordereau.designation}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center w-14">
                        {rt.bordereau.unit}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.localisationLabel}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-end w-20">
                        {rt.journal.qtyDay}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.app.notes}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entry.workLines || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="border border-slate-300 px-2.5 py-2 text-center">
                          {entry.worksSummary || '—'}
                        </td>
                      </tr>
                    ) : (
                      (entry.workLines || []).map((wk) => {
                        const art = articleMap.get(wk.articleId);
                        const pkSpan =
                          wk.pkStart || wk.pkEnd
                            ? ` (${[wk.pkStart, wk.pkEnd].filter(Boolean).join(' → ')})`
                            : '';
                        return (
                          <tr key={wk.id}>
                            <td className="border border-slate-300 px-2 py-1.5 font-mono-num font-bold">
                              {art?.prixNo || wk.articleId}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5">
                              {art
                                ? reportLang === 'ar'
                                  ? art.designationAr
                                  : art.designationFr
                                : '—'}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-center">
                              {art?.unit || '—'}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5">
                              {wk.location || '—'}
                              {pkSpan}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-end font-mono-num font-bold">
                              {formatMoroccanNumber(wk.qty, 2)}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5">
                              {wk.observation || '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </section>

              {/* 4. CONTRÔLES, ESSAIS ET RÉCEPTIONS */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                  {rt.journal.sectionControls}
                </div>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 font-bold">
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.controlNature}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.controlOuvrage}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.controlPvRef}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.controlPerformedBy}
                      </th>
                      <th className="border border-slate-300 px-2 py-1.5 text-start">
                        {rt.journal.controlResult}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entry.controlLines || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="border border-slate-300 px-2.5 py-2 text-center">
                          —
                        </td>
                      </tr>
                    ) : (
                      (entry.controlLines || []).map((ct) => (
                        <tr key={ct.id}>
                          <td className="border border-slate-300 px-2 py-1 font-medium">
                            {ct.nature}
                          </td>
                          <td className="border border-slate-300 px-2 py-1">
                            {ct.location || '—'}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 font-mono-num">
                            {ct.pvRef || '—'}
                          </td>
                          <td className="border border-slate-300 px-2 py-1">
                            {(rt.journal.performedByOptions as Record<string, string>)[
                              ct.performedBy
                            ] || ct.performedBy}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 font-bold">
                            {(rt.statuses as Record<string, string>)[ct.result] || ct.result}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>

              {/* 5. OBSERVATIONS GÉNÉRALES */}
              <section className="print-avoid-break">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                  {rt.journal.sectionObservations}
                </div>
                <div className="border border-slate-300 p-3 min-h-[54px] whitespace-pre-line leading-relaxed text-slate-800">
                  {entry.generalObservations || entry.issues || 'RAS.'}
                </div>
              </section>

              {/* ANNEXE – PHOTOS DU JOUR (2-col grid) */}
              {(entry.photos || []).length > 0 && (
                <section className="space-y-2">
                  <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs">
                    {rt.journal.sectionPhotos}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {entry.photos.map((ph, pIdx) => (
                      <figure
                        key={ph.id}
                        className="print-avoid-break border border-slate-300 rounded overflow-hidden"
                      >
                        <img
                          src={ph.dataUrl}
                          alt={ph.caption || `Photo ${pIdx + 1}`}
                          className="h-36 w-full object-cover border-b border-slate-200"
                          referrerPolicy="no-referrer"
                        />
                        <figcaption className="p-2 text-xs space-y-0.5">
                          <div className="font-bold text-slate-900">
                            #{pIdx + 1} · {ph.caption || formatDateDMY(entry.date)}
                          </div>
                          <div className="text-slate-700 font-mono-num">
                            {[ph.location, ph.geo || entry.geoLocation].filter(Boolean).join(' · ') ||
                              'Atalayoun'}
                          </div>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}

              {/* VISAS ET SIGNATURES */}
              <section className="print-avoid-break space-y-2 pt-2">
                <div className="bg-[#0f2942] text-white font-bold px-3 py-1.5 text-xs flex items-center justify-between">
                  <span>{rt.journal.sectionVisas}</span>
                  <span>
                    {rt.journal.authorLabel}: {entry.author || state.settings.defaultAuthor || 'MOHAMED JALI'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="border border-slate-300 rounded p-3 min-h-[115px] flex flex-col justify-between">
                    <div>
                      <div className="font-bold text-[#0f2942]">{rt.journal.visaTitulaire}</div>
                      <div className="text-slate-700 mt-1">
                        {entry.visas?.titulaireName || entry.entreprise || state.settings.entreprise}
                      </div>
                      <div className="font-mono-num text-slate-600">
                        {formatDateDMY(entry.visas?.titulaireDate || entry.date)}
                      </div>
                    </div>
                    {entry.visas?.titulaireSignature ? (
                      <img
                        src={entry.visas.titulaireSignature}
                        alt="Signature Titulaire"
                        className="h-14 object-contain mt-1"
                      />
                    ) : (
                      <div className="pt-8 text-slate-500 border-t border-dashed border-slate-300 mt-2">
                        {rt.rapports.signatureMention}
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-300 rounded p-3 min-h-[115px] flex flex-col justify-between">
                    <div>
                      <div className="font-bold text-[#0f2942]">{rt.journal.visaMoa}</div>
                      <div className="text-slate-700 mt-1">
                        {entry.visas?.moaName || entry.maitreOuvrage || state.settings.maitreOuvrage}
                      </div>
                      <div className="font-mono-num text-slate-600">
                        {formatDateDMY(entry.visas?.moaDate)}
                      </div>
                    </div>
                    {entry.visas?.moaSignature ? (
                      <img
                        src={entry.visas.moaSignature}
                        alt="Signature MOA"
                        className="h-14 object-contain mt-1"
                      />
                    ) : (
                      <div className="pt-8 text-slate-500 border-t border-dashed border-slate-300 mt-2">
                        {rt.rapports.signatureMention}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </article>
          );
        })}
      </div>
    </div>
  );
};
