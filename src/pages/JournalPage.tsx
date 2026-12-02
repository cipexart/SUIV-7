import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudRain,
  CloudSun,
  Download,
  FileImage,
  FileText,
  List,
  Map as MapIcon,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Sun,
  Thermometer,
  Truck,
  UserCheck,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { normalizeWeather } from '../data/journalDefaults';
import { exportDailyReportToXlsx } from '../lib/exporters';
import { formatDateDMY, formatMoroccanNumber, getTodayISO } from '../lib/formatters';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { DailyReportFormModal } from '../components/DailyReportFormModal';
import { DailyReportPrintView } from '../components/DailyReportPrintView';
import { JournalMapView } from '../components/JournalMapView';
import { PhotoDossierView } from '../components/PhotoDossierView';
import { StatusBadge } from '../components/StatusBadge';
import { JournalEntry, JournalReportStatus, WeatherType } from '../types/vrd';

function formatMonthLabel(ym: string, lang: 'fr' | 'ar'): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const dt = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export const JournalPage: React.FC = () => {
  const {
    state,
    globalSearch,
    updateJournalEntry,
    deleteJournalEntry,
    addToast,
  } = useProject();
  const { lang, t, isRTL } = useI18n();

  const todayISO = getTodayISO();
  const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'map'>('list');
  const [showPhotoDossier, setShowPhotoDossier] = useState(false);
  const [printState, setPrintState] = useState<{
    entries: JournalEntry[];
    isMonthlyBundle: boolean;
    monthLabel?: string;
  } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | undefined>(undefined);

  // Filters
  const [localSearch, setLocalSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | JournalReportStatus>('all');
  const [lotFilter, setLotFilter] = useState<string>('all');
  const [calendarMonth, setCalendarMonth] = useState<string>(() => todayISO.slice(0, 7));

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const totalJournalPhotos = useMemo(
    () => state.journal.reduce((sum, entry) => sum + (entry.photos?.length || 0), 0),
    [state.journal]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([todayISO.slice(0, 7)]);
    state.journal.forEach((j) => {
      if (j.date && j.date.length >= 7) set.add(j.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.journal, todayISO]);

  const filteredJournal = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return [...state.journal]
      .filter((j) => {
        if (monthFilter !== 'all' && !j.date.startsWith(monthFilter)) return false;
        const st: JournalReportStatus = j.status || 'finalise';
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        if (lotFilter !== 'all') {
          const touchesLot =
            (j.workLines || []).some((w) => articleMap.get(w.articleId)?.lotId === lotFilter) ||
            (j.articleIds || []).some((id) => articleMap.get(id)?.lotId === lotFilter);
          if (!touchesLot) return false;
        }
        if (q) {
          const workText = (j.workLines || [])
            .map((w) => {
              const a = articleMap.get(w.articleId);
              return `${a?.prixNo || ''} ${a?.designationFr || ''} ${a?.designationAr || ''} ${w.location} ${w.observation || ''}`;
            })
            .join(' ');
          const haystack = `${j.reportNo || ''} ${j.date} ${j.author || ''} ${j.worksSummary} ${j.generalObservations || ''} ${j.issues} ${j.instructions} ${j.equipment} ${workText}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || (b.reportNo || '').localeCompare(a.reportNo || ''));
  }, [state.journal, localSearch, globalSearch, monthFilter, statusFilter, lotFilter, articleMap]);

  const weatherIcon = (w?: WeatherType | string) => {
    const nw = normalizeWeather(w);
    if (nw === 'ensoleille') return <Sun className="h-4 w-4 text-amber-500" />;
    if (nw === 'partiellement_nuageux') return <CloudSun className="h-4 w-4 text-amber-400" />;
    if (nw === 'pluie_legere') return <CloudDrizzle className="h-4 w-4 text-sky-500" />;
    if (nw === 'pluie_forte') return <CloudRain className="h-4 w-4 text-blue-600" />;
    if (nw === 'vent_fort') return <Wind className="h-4 w-4 text-teal-600" />;
    if (nw === 'brouillard') return <CloudFog className="h-4 w-4 text-slate-500" />;
    return <Cloud className="h-4 w-4 text-slate-500" />;
  };

  const getWeatherLabel = (w?: WeatherType | string) => {
    const nw = normalizeWeather(w);
    return String((t.journal as Record<string, unknown>)[nw] || nw);
  };

  const openCreateModal = (dateOverride?: string) => {
    setEditingEntry(null);
    setPrefillDate(dateOverride);
    setShowModal(true);
  };

  const openEditModal = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setPrefillDate(undefined);
    setShowModal(true);
  };

  const handleAdvanceStatus = (entry: JournalEntry) => {
    const cur: JournalReportStatus = entry.status || 'finalise';
    const next: JournalReportStatus = cur === 'brouillon' ? 'finalise' : 'signe';
    updateJournalEntry(entry.id, { status: next });
    addToast(t.app.saved);
  };

  const handleMonthlyPdfBundle = () => {
    const targetYm =
      monthFilter !== 'all'
        ? monthFilter
        : viewMode === 'calendar'
        ? calendarMonth
        : availableMonths[0] || todayISO.slice(0, 7);

    const monthEntries = state.journal
      .filter((j) => j.date.startsWith(targetYm))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.reportNo || '').localeCompare(b.reportNo || ''));

    if (monthEntries.length === 0) {
      addToast(
        lang === 'ar'
          ? `لا توجد تقارير في ${formatMonthLabel(targetYm, lang)}.`
          : `Aucun rapport trouvé pour ${formatMonthLabel(targetYm, lang)}.`,
        'warning'
      );
      return;
    }

    setPrintState({
      entries: monthEntries,
      isMonthlyBundle: true,
      monthLabel: formatMonthLabel(targetYm, lang),
    });
  };

  // Calendar grid (Monday-first) + missing working days detection (Mon–Sat)
  const calendarModel = useMemo(() => {
    const [y, m] = calendarMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    // JS getDay(): 0=Sun,1=Mon..6=Sat -> convert to Mon=0..Sun=6
    const firstJsDay = new Date(y, m - 1, 1).getDay();
    const leadingBlanks = (firstJsDay + 6) % 7;

    const byDate = new Map<string, JournalEntry[]>();
    filteredJournal.forEach((j) => {
      const arr = byDate.get(j.date) || [];
      arr.push(j);
      byDate.set(j.date, arr);
    });

    let missingWorkdays = 0;
    const cells = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const iso = `${calendarMonth}-${String(day).padStart(2, '0')}`;
      const jsDay = new Date(y, m - 1, day).getDay();
      const isWorkingDay = jsDay !== 0; // Mon-Sat
      const entries = byDate.get(iso) || [];
      const isMissing =
        isWorkingDay &&
        entries.length === 0 &&
        iso <= todayISO &&
        iso >= state.settings.osDate;
      if (isMissing) missingWorkdays += 1;
      return { iso, day, isWorkingDay, isMissing, entries };
    });

    const weekdayLabels =
      lang === 'ar'
        ? ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
        : ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

    return { leadingBlanks, cells, missingWorkdays, weekdayLabels };
  }, [calendarMonth, filteredJournal, todayISO, state.settings.osDate, lang]);

  const hasActiveFilters =
    Boolean(localSearch.trim()) ||
    monthFilter !== 'all' ||
    statusFilter !== 'all' ||
    lotFilter !== 'all';

  if (showPhotoDossier) {
    return <PhotoDossierView onBack={() => setShowPhotoDossier(false)} />;
  }

  if (printState) {
    return (
      <DailyReportPrintView
        entries={printState.entries}
        isMonthlyBundle={printState.isMonthlyBundle}
        bundleMonthLabel={printState.monthLabel}
        onBack={() => setPrintState(null)}
      />
    );
  }

  return (
    <div className="space-y-4 animate-page-in">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'list'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>{t.journal.listView}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'calendar'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>{t.journal.calendarView}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'map'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>{t.journal.mapView}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleMonthlyPdfBundle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <FileText className="h-3.5 w-3.5 text-sky-600" />
            <span>{t.journal.exportMonthlyPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPhotoDossier(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#173a5c] transition-colors"
          >
            <FileImage className="h-3.5 w-3.5 text-orange-300" />
            <span>
              {t.journal.photoDossierBtn} ({totalJournalPhotos})
            </span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.journal.newEntry}</span>
          </button>
        </div>
      </div>

      {/* Filters Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-56 sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={t.app.searchPlaceholder}
              className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              if (e.target.value !== 'all') setCalendarMonth(e.target.value);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
          >
            <option value="all">
              {t.app.all} ({t.journal.filterMonth})
            </option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatMonthLabel(ym, lang)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | JournalReportStatus)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold"
          >
            <option value="all">
              {t.app.all} ({t.app.status})
            </option>
            <option value="brouillon">{t.statuses.brouillon}</option>
            <option value="finalise">{t.statuses.finalise}</option>
            <option value="signe">{t.statuses.signe}</option>
          </select>

          <select
            value={lotFilter}
            onChange={(e) => setLotFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold max-w-[210px]"
          >
            <option value="all">
              {t.app.all} ({t.journal.filterLot})
            </option>
            {state.lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {lang === 'ar' ? l.nameAr : l.nameFr}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                setMonthFilter('all');
                setStatusFilter('all');
                setLotFilter('all');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t.bordereau.clearFilter}</span>
            </button>
          )}
        </div>

        <div className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
          {filteredJournal.length} / {state.journal.length}
        </div>
      </div>

      {/* Main Content View */}
      {viewMode === 'map' ? (
        <JournalMapView
          entries={filteredJournal}
          articleMap={articleMap}
          onEditEntry={openEditModal}
        />
      ) : viewMode === 'calendar' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => shiftMonth(m, -1))}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
              </button>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 min-w-[160px] text-center capitalize">
                {formatMonthLabel(calendarMonth, lang)}
              </span>
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => shiftMonth(m, 1))}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {calendarModel.missingWorkdays > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold font-mono-num">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    {calendarModel.missingWorkdays} {t.journal.missingWorkdaysNotice}
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setCalendarMonth(todayISO.slice(0, 7))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {t.app.today}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-700 dark:text-slate-300 pb-1 border-b border-slate-100 dark:border-slate-800">
            {calendarModel.weekdayLabels.map((lbl) => (
              <div key={lbl} className="py-1">
                {lbl}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {Array.from({ length: calendarModel.leadingBlanks }).map((_, i) => (
              <div
                key={`blank-${i}`}
                className="hidden md:block min-h-[96px] rounded-xl bg-slate-50/30 dark:bg-slate-900/30"
              />
            ))}

            {calendarModel.cells.map((d) => (
              <div
                key={d.iso}
                className={`min-h-[96px] rounded-xl border p-2 text-xs flex flex-col justify-between transition-colors ${
                  d.entries.length > 0
                    ? 'border-sky-300 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30'
                    : d.isMissing
                    ? 'border-dashed border-amber-400 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/25'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/25'
                }`}
              >
                <div className="flex items-center justify-between font-mono-num text-xs font-bold text-slate-900 dark:text-slate-100">
                  <span>{d.day}</span>
                  {d.entries[0] ? (
                    weatherIcon(d.entries[0].weather)
                  ) : d.isMissing ? (
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                  ) : null}
                </div>

                {d.entries.length > 0 ? (
                  <div className="space-y-1 mt-1">
                    {d.entries.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => openEditModal(e)}
                        className="text-start w-full rounded-lg p-1 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-num font-bold text-xs text-sky-800 dark:text-sky-300">
                            {e.reportNo || 'RJ'}
                          </span>
                          <StatusBadge status={e.status || 'finalise'} />
                        </div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 line-clamp-2 mt-0.5">
                          {e.worksSummary}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : d.isMissing ? (
                  <button
                    type="button"
                    onClick={() => openCreateModal(d.iso)}
                    className="mt-2 w-full py-1 px-2 rounded-lg bg-white/90 dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 font-bold text-xs hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                  >
                    {t.journal.createForDate}
                  </button>
                ) : (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openCreateModal(d.iso)}
                      className="text-xs font-semibold text-slate-500 hover:text-orange-600"
                      title={t.journal.newEntry}
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredJournal.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-600 dark:text-slate-300">
              {t.app.noResults}
            </div>
          ) : (
            filteredJournal.map((entry) => {
              const reportStatus: JournalReportStatus = entry.status || 'finalise';
              const totalStaff =
                entry.staffLines && entry.staffLines.length > 0
                  ? entry.staffLines.reduce((s, r) => s + (Number(r.count) || 0), 0)
                  : entry.workersCount;
              const totalEquip =
                entry.equipmentLines && entry.equipmentLines.length > 0
                  ? entry.equipmentLines.reduce((s, r) => s + (Number(r.count) || 0), 0)
                  : 0;
              const controls = entry.controlLines || [];
              const nonConformeCount = controls.filter((c) => c.result === 'non_conforme').length;

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      {entry.reportNo && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#0f2942] text-white font-mono-num font-bold">
                          {entry.reportNo}
                        </span>
                      )}
                      <span className="font-mono-num font-bold text-sm text-slate-900 dark:text-slate-100">
                        {formatDateDMY(entry.date)}
                      </span>
                      <StatusBadge status={reportStatus} />

                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                        {weatherIcon(entry.weather)}
                        <span>{getWeatherLabel(entry.weather)}</span>
                        {entry.temperatureC !== undefined && (
                          <span className="inline-flex items-center gap-0.5 font-mono-num text-slate-800 dark:text-slate-100">
                            <Thermometer className="h-3.5 w-3.5 text-orange-500" />
                            {entry.temperatureC}°C
                          </span>
                        )}
                      </span>

                      <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-100 font-mono-num font-semibold">
                        <Users className="h-3.5 w-3.5 text-sky-600" />
                        {totalStaff}
                      </span>

                      {totalEquip > 0 && (
                        <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-100 font-mono-num font-semibold">
                          <Truck className="h-3.5 w-3.5 text-amber-600" />
                          {totalEquip}
                        </span>
                      )}

                      {entry.author && (
                        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                          <span>{entry.author}</span>
                        </span>
                      )}

                      {entry.geoLocation && (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400 font-mono-num">
                          <MapPin className="h-3.5 w-3.5" />
                          {entry.geoLocation}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {reportStatus !== 'signe' && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                        >
                          <span>
                            {reportStatus === 'brouillon'
                              ? t.journal.saveFinalizeBtn
                              : t.journal.saveSignBtn}
                          </span>
                          <ArrowRight className={`h-3 w-3 ${isRTL ? 'rotate-180' : ''}`} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setPrintState({ entries: [entry], isMonthlyBundle: false })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        title={t.journal.exportReportPdf}
                      >
                        <Printer className="h-3.5 w-3.5 text-sky-600" />
                        <span className="hidden sm:inline">PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          exportDailyReportToXlsx(entry, state.articles, state.settings, lang)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        title={t.journal.exportReportExcel}
                      >
                        <Download className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="hidden sm:inline">Excel</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                        title={t.app.edit}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <ConfirmDeleteButton
                        onConfirm={() => {
                          deleteJournalEntry(entry.id);
                          addToast(t.app.deleted, 'info');
                        }}
                      />
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                    <div className="lg:col-span-8 space-y-2.5">
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {t.journal.sectionWorks}
                      </div>

                      {entry.workLines && entry.workLines.length > 0 ? (
                        <div className="space-y-1.5">
                          {entry.workLines.map((wk) => {
                            const art = articleMap.get(wk.articleId);
                            return (
                              <div
                                key={wk.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 px-3 py-2"
                              >
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="font-mono-num font-bold text-sky-800 dark:text-sky-300">
                                    {art?.prixNo || wk.articleId}
                                  </span>
                                  <span className="font-medium text-slate-900 dark:text-slate-100">
                                    {art
                                      ? lang === 'ar'
                                        ? art.designationAr
                                        : art.designationFr
                                      : ''}
                                  </span>
                                  {wk.location && (
                                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold">
                                      {wk.location}
                                      {wk.pkStart || wk.pkEnd
                                        ? ` (${wk.pkStart || ''}→${wk.pkEnd || ''})`
                                        : ''}
                                    </span>
                                  )}
                                  {wk.observation && (
                                    <span className="text-slate-600 dark:text-slate-300">
                                      · {wk.observation}
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                                  {formatMoroccanNumber(wk.qty, 2)} {art?.unit || ''}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                          {entry.worksSummary}
                        </p>
                      )}

                      {entry.equipment && (
                        <div className="text-slate-700 dark:text-slate-300">
                          <strong>{t.journal.equipment}:</strong> {entry.equipment}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-4 space-y-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {t.journal.sectionControls}
                        </span>
                        {controls.length > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold font-mono-num ${
                              nonConformeCount > 0
                                ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                                : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {controls.length}{' '}
                            {nonConformeCount > 0 ? `(${nonConformeCount} NC)` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                            0
                          </span>
                        )}
                      </div>

                      {(entry.generalObservations || entry.issues) && (
                        <div>
                          <div className="font-bold text-amber-800 dark:text-amber-400">
                            {t.journal.sectionObservations}
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                            {entry.generalObservations || entry.issues}
                          </p>
                        </div>
                      )}

                      {entry.instructions && !entry.generalObservations && (
                        <div>
                          <div className="font-bold text-slate-700 dark:text-slate-200">
                            {t.journal.instructions}
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                            {entry.instructions}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Photos Strip */}
                  {entry.photos.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {entry.photos.map((ph) => (
                        <div
                          key={ph.id}
                          className="w-44 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800/40"
                        >
                          <img
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-24 w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="p-2 space-y-0.5 text-xs">
                            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {ph.caption || formatDateDMY(entry.date)}
                            </div>
                            {ph.location && (
                              <div className="text-xs text-slate-700 dark:text-slate-300 truncate">
                                {ph.location}
                              </div>
                            )}
                            {(ph.geo || entry.geoLocation) && (
                              <div className="text-xs text-sky-700 dark:text-sky-400 font-mono-num truncate">
                                {ph.geo || entry.geoLocation}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Structured Daily Report Modal */}
      {showModal && (
        <DailyReportFormModal
          editingEntry={editingEntry}
          initialDate={prefillDate}
          onClose={() => {
            setShowModal(false);
            setEditingEntry(null);
            setPrefillDate(undefined);
          }}
        />
      )}
    </div>
  );
};
