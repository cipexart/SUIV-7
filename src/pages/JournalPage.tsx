import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  Cloud,
  CloudRain,
  FileImage,
  List,
  Map as MapIcon,
  MapPin,
  Mic,
  Pencil,
  Plus,
  Sun,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, getTodayISO } from '../lib/formatters';
import { compressImageFile } from '../lib/exporters';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { PhotoDossierView } from '../components/PhotoDossierView';
import { JournalMapView } from '../components/JournalMapView';
import { JournalEntry, JournalPhoto, WeatherType } from '../types/vrd';

export const JournalPage: React.FC = () => {
  const { state, globalSearch, addJournalEntry, updateJournalEntry, deleteJournalEntry, addToast } =
    useProject();
  const { lang, t } = useI18n();

  const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'map'>('list');
  const [showPhotoDossier, setShowPhotoDossier] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [isListening, setIsListening] = useState(false);

  const totalJournalPhotos = useMemo(
    () => state.journal.reduce((sum, entry) => sum + (entry.photos?.length || 0), 0),
    [state.journal]
  );

  const [form, setForm] = useState<{
    date: string;
    weather: WeatherType;
    workersCount: number;
    equipment: string;
    articleIds: string[];
    worksSummary: string;
    issues: string;
    instructions: string;
    photos: JournalPhoto[];
    geoLocation: string;
  }>({
    date: getTodayISO(),
    weather: 'ensoleille',
    workersCount: 35,
    equipment: '',
    articleIds: [],
    worksSummary: '',
    issues: '',
    instructions: '',
    photos: [],
    geoLocation: '',
  });

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const filteredJournal = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return state.journal;
    return state.journal.filter((j) =>
      `${j.worksSummary} ${j.issues} ${j.instructions} ${j.equipment} ${j.date}`
        .toLowerCase()
        .includes(q)
    );
  }, [state.journal, globalSearch]);

  const weatherIcon = (w: WeatherType) => {
    if (w === 'ensoleille') return <Sun className="h-4 w-4 text-amber-500" />;
    if (w === 'pluvieux') return <CloudRain className="h-4 w-4 text-sky-500" />;
    if (w === 'vent_fort') return <Wind className="h-4 w-4 text-teal-500" />;
    return <Cloud className="h-4 w-4 text-slate-400" />;
  };

  const openCreateModal = () => {
    setEditingEntry(null);
    setForm({
      date: getTodayISO(),
      weather: 'ensoleille',
      workersCount: 35,
      equipment: '',
      articleIds: [],
      worksSummary: '',
      issues: '',
      instructions: '',
      photos: [],
      geoLocation: '',
    });
    setShowModal(true);
  };

  const openEditModal = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setForm({
      date: entry.date,
      weather: entry.weather,
      workersCount: entry.workersCount,
      equipment: entry.equipment,
      articleIds: [...entry.articleIds],
      worksSummary: entry.worksSummary,
      issues: entry.issues,
      instructions: entry.instructions,
      photos: [...entry.photos],
      geoLocation: entry.geoLocation || '',
    });
    setShowModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const uploaded: JournalPhoto[] = [];
    for (let i = 0; i < Math.min(files.length, 4); i++) {
      try {
        const dataUrl = await compressImageFile(files[i], 800, 0.7);
        uploaded.push({
          id: `ph-${Date.now()}-${i}`,
          dataUrl,
          caption: files[i].name,
          geo: form.geoLocation || undefined,
        });
      } catch {
        // ignore invalid image
      }
    }
    setForm((prev) => ({ ...prev, photos: [...prev.photos, ...uploaded] }));
  };

  const handleGeotag = () => {
    const applyCoords = (coords: string) => {
      setForm((p) => ({
        ...p,
        geoLocation: coords,
        photos: p.photos.map((ph) => (ph.geo ? ph : { ...ph, geo: coords })),
      }));
    };

    if (!navigator.geolocation) {
      applyCoords('35.1978° N, 2.8935° W (Atalayoun)');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(4)}° N, ${Math.abs(
          pos.coords.longitude
        ).toFixed(4)}° W`;
        applyCoords(coords);
        addToast(coords, 'info');
      },
      () => {
        applyCoords('35.1978° N, 2.8935° W (Atalayoun)');
      }
    );
  };

  const handleVoiceNote = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      addToast(
        lang === 'ar'
          ? 'الإملاء الصوتي غير مدعوم في هذا المتصفح، يرجى الكتابة يدوياً.'
          : 'Dictée vocale non supportée par ce navigateur.',
        'warning'
      );
      return;
    }
    const rec = new SR();
    rec.lang = lang === 'ar' ? 'ar-MA' : 'fr-FR';
    rec.interimResults = false;
    setIsListening(true);
    rec.onresult = (e) => {
      const txt = e.results[0]?.[0]?.transcript || '';
      setForm((p) => ({
        ...p,
        worksSummary: p.worksSummary ? `${p.worksSummary} ${txt}` : txt,
      }));
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.worksSummary.trim()) return;
    if (editingEntry) {
      updateJournalEntry(editingEntry.id, { ...form });
    } else {
      addJournalEntry({
        id: `j-${Date.now()}`,
        ...form,
      });
    }
    setShowModal(false);
    addToast(t.app.saved);
  };

  const calendarDays = useMemo(() => {
    const today = getTodayISO();
    const ym = today.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const byDate = new Map<string, JournalEntry[]>();
    filteredJournal.forEach((j) => {
      const arr = byDate.get(j.date) || [];
      arr.push(j);
      byDate.set(j.date, arr);
    });
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayStr = String(i + 1).padStart(2, '0');
      const iso = `${ym}-${dayStr}`;
      return { iso, day: i + 1, entries: byDate.get(iso) || [] };
    });
  }, [filteredJournal]);

  if (showPhotoDossier) {
    return <PhotoDossierView onBack={() => setShowPhotoDossier(false)} />;
  }

  return (
    <div className="space-y-4 animate-page-in">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'list'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>{t.journal.listView}</span>
          </button>
          <button
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'calendar'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>{t.journal.calendarView}</span>
          </button>
          <button
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              viewMode === 'map'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>{t.journal.mapView}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.journal.newEntry}</span>
          </button>
        </div>
      </div>

      {viewMode === 'map' ? (
        <JournalMapView
          entries={filteredJournal}
          articleMap={articleMap}
          onEditEntry={openEditModal}
        />
      ) : viewMode === 'calendar' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {calendarDays.map((d) => (
              <div
                key={d.iso}
                className={`min-h-[88px] rounded-xl border p-2 text-xs ${
                  d.entries.length > 0
                    ? 'border-sky-300 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30'
                    : 'border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30'
                }`}
              >
                <div className="flex items-center justify-between font-mono-num text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span>{d.day}</span>
                  {d.entries[0] && weatherIcon(d.entries[0].weather)}
                </div>
                {d.entries.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => openEditModal(e)}
                    className="mt-1.5 text-start w-full text-xs text-slate-800 dark:text-slate-200 line-clamp-2 font-medium hover:text-sky-600"
                  >
                    {e.worksSummary}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredJournal.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
              {t.app.noResults}
            </div>
          ) : (
            filteredJournal.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono-num font-bold text-sm text-slate-900 dark:text-slate-100">
                      {formatDateDMY(entry.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      {weatherIcon(entry.weather)}
                      <span>{(t.journal as Record<string, string>)[entry.weather]}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-200 font-mono-num font-semibold">
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      {entry.workersCount}
                    </span>
                    {entry.geoLocation && (
                      <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400 font-mono-num">
                        <MapPin className="h-3.5 w-3.5" />
                        {entry.geoLocation}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(entry)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="md:col-span-2 space-y-2">
                    <div>
                      <div className="font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                        {t.journal.worksSummary}
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                        {entry.worksSummary}
                      </p>
                    </div>
                    {entry.equipment && (
                      <div className="text-slate-600 dark:text-slate-400">
                        <strong>{t.journal.equipment}:</strong> {entry.equipment}
                      </div>
                    )}
                    {entry.articleIds.length > 0 && (
                      <div className="text-xs text-sky-700 dark:text-sky-400 font-medium font-mono-num">
                        {t.journal.linkedArticles}:{' '}
                        {entry.articleIds
                          .map((id) => articleMap.get(id)?.prixNo)
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                    {entry.issues && (
                      <div>
                        <div className="font-bold text-amber-700 dark:text-amber-400">
                          {t.journal.issues}
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 mt-0.5">{entry.issues}</p>
                      </div>
                    )}
                    {entry.instructions && (
                      <div>
                        <div className="font-bold text-slate-700 dark:text-slate-300">
                          {t.journal.instructions}
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                          {entry.instructions}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {entry.photos.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-2">
                    {entry.photos.map((ph) => (
                      <div
                        key={ph.id}
                        className="w-40 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800/40"
                      >
                        <img
                          src={ph.dataUrl}
                          alt={ph.caption}
                          className="h-24 w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="p-2 space-y-0.5 text-xs">
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {ph.caption || formatDateDMY(entry.date)}
                          </div>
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
            ))
          )}
        </div>
      )}

      {/* Create / Edit Journal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingEntry ? `${t.app.edit} — ${formatDateDMY(editingEntry.date)}` : t.journal.newEntry}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.app.date}</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.journal.weather}</label>
                  <select
                    value={form.weather}
                    onChange={(e) => setForm({ ...form, weather: e.target.value as WeatherType })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="ensoleille">{t.journal.ensoleille}</option>
                    <option value="nuageux">{t.journal.nuageux}</option>
                    <option value="pluvieux">{t.journal.pluvieux}</option>
                    <option value="vent_fort">{t.journal.vent_fort}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.journal.workers}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.workersCount}
                    onChange={(e) => setForm({ ...form, workersCount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">{t.journal.equipment}</label>
                <input
                  value={form.equipment}
                  onChange={(e) => setForm({ ...form, equipment: e.target.value })}
                  placeholder="Pelle CAT 320, Compacteur, Camions..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">{t.journal.worksSummary}</label>
                  <button
                    type="button"
                    onClick={handleVoiceNote}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      isListening
                        ? 'bg-red-600 text-white border-red-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    <span>{isListening ? t.journal.listening : t.journal.voiceNote}</span>
                  </button>
                </div>
                <textarea
                  required
                  rows={3}
                  value={form.worksSummary}
                  onChange={(e) => setForm({ ...form, worksSummary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.journal.issues}</label>
                  <textarea
                    rows={2}
                    value={form.issues}
                    onChange={(e) => setForm({ ...form, issues: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.journal.instructions}</label>
                  <textarea
                    rows={2}
                    value={form.instructions}
                    onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{t.journal.addPhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleGeotag}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold"
                >
                  <MapPin className="h-3.5 w-3.5 text-sky-600" />
                  <span>{form.geoLocation || t.journal.geotag}</span>
                </button>
              </div>

              {form.photos.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {form.photos.map((ph) => (
                    <div
                      key={ph.id}
                      className="relative flex items-start gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40"
                    >
                      <img
                        src={ph.dataUrl}
                        alt={ph.caption}
                        className="h-16 w-20 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          type="text"
                          value={ph.caption}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              photos: p.photos.map((x) =>
                                x.id === ph.id ? { ...x, caption: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder={t.journal.photoCaption}
                          className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <input
                          type="text"
                          value={ph.geo || ''}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              photos: p.photos.map((x) =>
                                x.id === ph.id ? { ...x, geo: e.target.value } : x
                              ),
                            }))
                          }
                          placeholder={t.journal.photoGps}
                          className="w-full px-2 py-1 text-xs font-mono-num rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            photos: p.photos.filter((x) => x.id !== ph.id),
                          }))
                        }
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title={t.app.delete}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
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
