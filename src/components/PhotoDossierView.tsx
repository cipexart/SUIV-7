import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Camera,
  MapPin,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, getTodayISO } from '../lib/formatters';
import { normalizeWeather } from '../data/journalDefaults';

interface PhotoDossierViewProps {
  onBack: () => void;
}

export const PhotoDossierView: React.FC<PhotoDossierViewProps> = ({ onBack }) => {
  const { state } = useProject();
  const { t, isRTL } = useI18n();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [marginPreset, setMarginPreset] = useState<'normal' | 'formal'>('formal');

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const groupedLogs = useMemo(() => {
    const withPhotos = state.journal.filter((entry) => {
      if (!entry.photos || entry.photos.length === 0) return false;
      if (dateFrom && entry.date < dateFrom) return false;
      if (dateTo && entry.date > dateTo) return false;
      return true;
    });

    return [...withPhotos].sort((a, b) =>
      sortOrder === 'desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    );
  }, [state.journal, dateFrom, dateTo, sortOrder]);

  const totalPhotos = useMemo(
    () => groupedLogs.reduce((sum, entry) => sum + entry.photos.length, 0),
    [groupedLogs]
  );

  const coveredRange = useMemo(() => {
    if (groupedLogs.length === 0) return null;
    const dates = groupedLogs.map((e) => e.date).sort();
    return { start: dates[0], end: dates[dates.length - 1] };
  }, [groupedLogs]);

  const marginClass =
    marginPreset === 'formal' ? 'print-sheet-formal' : 'print-sheet-normal';

  let runningPhotoNum = 0;

  return (
    <div className="space-y-4 animate-page-in">
      {/* Toolbar */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className={`h-3.5 w-3.5 ${isRTL ? 'rotate-180' : ''}`} />
            <span>{t.journal.backToJournal}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="font-semibold">{t.journal.dateFrom}</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="font-semibold">{t.journal.dateTo}</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
              />
            </label>
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                title={t.app.filter}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-sky-600" />
            <span>
              {sortOrder === 'desc' ? t.journal.newestFirst : t.journal.oldestFirst}
            </span>
          </button>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setMarginPreset('normal')}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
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
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                marginPreset === 'formal'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.rapports.marginFormal}
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={totalPhotos === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#173a5c] disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{t.app.printPdf}</span>
          </button>
        </div>
      </div>

      {/* A4 Sheet Wrapper */}
      <div className="rounded-2xl bg-slate-200/75 dark:bg-slate-950/70 p-3 sm:p-6 overflow-x-auto print:bg-transparent print:p-0">
        <article
          dir={isRTL ? 'rtl' : 'ltr'}
          className={`print-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 border border-slate-300 shadow-xl rounded-sm space-y-6 ${marginClass}`}
        >
          {/* Formal Header */}
          <header className="border-b border-slate-300 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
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
                <h2 className="text-xl font-bold text-slate-900 mt-1">
                  {t.journal.photoDossierTitle}
                </h2>
                <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
                  {state.settings.projectName}
                </p>
              </div>
            </div>

            <div className="text-xs font-mono-num text-slate-700 space-y-1 sm:text-end shrink-0">
              <div>{state.settings.maitreOuvrage}</div>
              <div>{state.settings.entreprise}</div>
              <div className="text-xs text-slate-700">
                {t.app.date}: {formatDateDMY(getTodayISO())}
              </div>
            </div>
          </header>

          {/* Summary Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3 text-xs print-avoid-break">
            <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-3">
              <div className="text-slate-500">{t.journal.totalPhotos}</div>
              <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                {totalPhotos}
              </div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-3">
              <div className="text-slate-500">{t.journal.documentedDays}</div>
              <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                {groupedLogs.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-3">
              <div className="text-slate-500">{t.rapports.periodRange}</div>
              <div className="text-sm font-bold font-mono-num text-slate-900 mt-1">
                {coveredRange
                  ? `${formatDateDMY(coveredRange.start)} → ${formatDateDMY(coveredRange.end)}`
                  : '—'}
              </div>
            </div>
          </section>

          {/* Grouped Daily Logs */}
          {groupedLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
              <Camera className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-600">{t.journal.noPhotosFound}</p>
              <button
                type="button"
                onClick={onBack}
                className="no-print inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700"
              >
                <span>{t.journal.backToJournal}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedLogs.map((entry) => {
                const linkedPrix = entry.articleIds
                  .map((id) => articleMap.get(id)?.prixNo)
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <section key={entry.id} className="space-y-3">
                    {/* Log Group Header */}
                    <div className="print-avoid-break rounded-xl border border-slate-300 bg-slate-100/80 px-4 py-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                          <span className="font-mono-num text-sm">
                            {formatDateDMY(entry.date)}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="font-medium text-slate-700">
                            {String(
                              (t.journal as Record<string, unknown>)[normalizeWeather(entry.weather)] ||
                                entry.weather
                            )}
                          </span>
                          {linkedPrix && (
                            <>
                              <span aria-hidden="true" className="text-slate-400">
                                ·
                              </span>
                              <span className="font-mono-num text-sky-800">
                                {linkedPrix}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-800">
                          <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                          <span>{entry.geoLocation || t.journal.gpsNotRecorded}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">
                        {entry.worksSummary}
                      </p>
                    </div>

                    {/* 2-Column Photo Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-4">
                      {entry.photos.map((ph) => {
                        runningPhotoNum += 1;
                        const gps = ph.geo || entry.geoLocation || t.journal.gpsNotRecorded;
                        return (
                          <figure
                            key={ph.id}
                            className="print-avoid-break rounded-xl border border-slate-300 bg-white overflow-hidden flex flex-col"
                          >
                            <div className="h-52 w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                              <img
                                src={ph.dataUrl}
                                alt={ph.caption || `Photo ${runningPhotoNum}`}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <figcaption className="p-3 space-y-1.5 text-xs flex-1 flex flex-col justify-between">
                              <div>
                                <div className="flex items-center justify-between gap-2 text-xs text-slate-700 font-mono-num">
                                  <span className="font-bold text-slate-900">
                                    #{String(runningPhotoNum).padStart(2, '0')}
                                  </span>
                                  <span>{formatDateDMY(entry.date)}</span>
                                </div>
                                <div className="font-semibold text-slate-900 mt-1 leading-snug">
                                  {ph.caption || `Photo #${runningPhotoNum}`}
                                </div>
                              </div>
                              <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5 text-xs font-mono-num text-slate-700">
                                <MapPin className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                                <span className="truncate">
                                  {ph.location ? `${ph.location} · ${gps}` : gps}
                                </span>
                              </div>
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* Formal Visas & Footer */}
          <section className="pt-4 border-t border-slate-300 print-avoid-break space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl border border-slate-300 p-3 min-h-[92px] flex flex-col justify-between">
                <div className="font-bold">{t.rapports.visaBet}</div>
                <div className="text-xs text-slate-700">{state.settings.officeName}</div>
                <div className="pt-5 text-xs text-slate-600 border-t border-dashed border-slate-200">
                  {t.rapports.signatureMention}
                </div>
              </div>
              <div className="rounded-xl border border-slate-300 p-3 min-h-[92px] flex flex-col justify-between">
                <div className="font-bold">{t.rapports.visaEnt}</div>
                <div className="text-xs text-slate-700">{state.settings.entreprise}</div>
                <div className="pt-5 text-xs text-slate-600 border-t border-dashed border-slate-200">
                  {t.rapports.signatureMention}
                </div>
              </div>
              <div className="rounded-xl border border-slate-300 p-3 min-h-[92px] flex flex-col justify-between">
                <div className="font-bold">{t.rapports.visaMo}</div>
                <div className="text-xs text-slate-700">{state.settings.maitreOuvrage}</div>
                <div className="pt-5 text-xs text-slate-600 border-t border-dashed border-slate-200">
                  {t.rapports.signatureMention}
                </div>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {t.journal.photoDossierTitle} · {t.journal.groupByDay}
              </span>
              <span className="font-mono-num text-slate-700">
                {state.settings.marcheNo} · {formatDateDMY(getTodayISO())}
              </span>
            </footer>
          </section>
        </article>
      </div>
    </div>
  );
};
