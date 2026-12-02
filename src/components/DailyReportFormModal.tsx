import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudRain,
  CloudSun,
  Copy,
  Files,
  MapPin,
  Mic,
  Minus,
  Plus,
  ShieldAlert,
  Sun,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  buildJournalCompatFields,
  createDefaultReferenceLists,
  DEFAULT_BET_LOGO_SVG,
  DEFAULT_MOA_LOGO_SVG,
  formatJournalReportNumber,
  GENERAL_OBS_CHIPS,
  normalizeWeather,
  WEATHER_OPTIONS,
  WORK_OBSERVATION_CHIPS,
} from '../data/journalDefaults';
import { compressImageFile } from '../lib/exporters';
import { formatDateDMY, formatMoroccanNumber, getTodayISO } from '../lib/formatters';
import { SearchableOption, SearchableSelect } from './SearchableSelect';
import { SignaturePad } from './SignaturePad';
import {
  ControlPerformedBy,
  ControlResult,
  JournalControlLine,
  JournalEntry,
  JournalEquipmentLine,
  JournalPhoto,
  JournalReportStatus,
  JournalStaffLine,
  JournalVisas,
  JournalWorkLine,
  NonConformity,
  WeatherType,
} from '../types/vrd';

const DRAFT_STORAGE_KEY = 'vrd_atalayoun_journal_draft_v1';

interface DailyReportFormModalProps {
  editingEntry: JournalEntry | null;
  initialDate?: string;
  onClose: () => void;
}

interface ReportFormState {
  reportNo: string;
  date: string;
  status: JournalReportStatus;
  weather: WeatherType | '';
  temperatureC: string;
  maitreOuvrage: string;
  betSuivi: string;
  entreprise: string;
  author: string;
  staffLines: JournalStaffLine[];
  equipmentLines: JournalEquipmentLine[];
  workLines: JournalWorkLine[];
  controlLines: JournalControlLine[];
  generalObservations: string;
  photos: JournalPhoto[];
  geoLocation: string;
  visas: JournalVisas;
}

function getNextReportNo(journal: JournalEntry[]): string {
  let maxN = 0;
  for (const j of journal) {
    const m = (j.reportNo || '').match(/(\d+)/);
    if (m) {
      maxN = Math.max(maxN, parseInt(m[1], 10));
    }
  }
  return formatJournalReportNumber(Math.max(maxN, journal.length) + 1);
}

export const DailyReportFormModal: React.FC<DailyReportFormModalProps> = ({
  editingEntry,
  initialDate,
  onClose,
}) => {
  const {
    state,
    addJournalEntry,
    updateJournalEntry,
    addReferenceItem,
    addNonConformity,
    addToast,
  } = useProject();
  const { lang, t } = useI18n();

  const refLists = useMemo(
    () => state.referenceLists || createDefaultReferenceLists(),
    [state.referenceLists]
  );

  const entreprisesList = useMemo(() => {
    const base = state.settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L.';
    const subs = state.settings.subcontractors || [base];
    return Array.from(new Set([base, ...subs].filter(Boolean)));
  }, [state.settings.entreprise, state.settings.subcontractors]);

  const usersList = useMemo(() => {
    const def = state.settings.defaultAuthor || 'MOHAMED JALI';
    const list = state.settings.users || [def];
    return Array.from(new Set([def, ...list].filter(Boolean)));
  }, [state.settings.defaultAuthor, state.settings.users]);

  const buildBlankState = (): ReportFormState => {
    const dateVal = initialDate || getTodayISO();
    const ent = state.settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L.';
    return {
      reportNo: getNextReportNo(state.journal),
      date: dateVal,
      status: 'brouillon',
      weather: 'ensoleille',
      temperatureC: '24',
      maitreOuvrage: state.settings.maitreOuvrage || 'MARCHICA MED S.A',
      betSuivi: state.settings.betSuiviName || 'ELITE ENGINEERING',
      entreprise: ent,
      author: state.settings.defaultAuthor || 'MOHAMED JALI',
      staffLines: [
        { id: `st-${Date.now()}-1`, category: 'Chef de chantier', entreprise: ent, count: 1, observation: '' },
        { id: `st-${Date.now()}-2`, category: 'Canalisateur', entreprise: ent, count: 4, observation: '' },
        { id: `st-${Date.now()}-3`, category: 'Manœuvre', entreprise: ent, count: 6, observation: '' },
      ],
      equipmentLines: [
        { id: `eq-${Date.now()}-1`, equipment: 'Pelle sur chenilles', entreprise: ent, count: 1, observation: '' },
        { id: `eq-${Date.now()}-2`, equipment: 'Camion benne', entreprise: ent, count: 2, observation: '' },
      ],
      workLines: [
        {
          id: `wk-${Date.now()}-1`,
          articleId: state.articles[0]?.id || '',
          location: refLists.locations.find((l) => l.visible)?.labelFr || 'Voie 6-5',
          pkStart: '',
          pkEnd: '',
          qty: 0,
          observation: 'En cours',
        },
      ],
      controlLines: [],
      generalObservations: '',
      photos: [],
      geoLocation: '',
      visas: {
        titulaireName: '',
        titulaireDate: dateVal,
        moaName: '',
        moaDate: '',
      },
    };
  };

  const buildFromEntry = (entry: JournalEntry): ReportFormState => ({
    reportNo: entry.reportNo || formatJournalReportNumber(1),
    date: entry.date,
    status: entry.status || 'brouillon',
    weather: normalizeWeather(entry.weather),
    temperatureC: entry.temperatureC !== undefined ? String(entry.temperatureC) : '',
    maitreOuvrage: entry.maitreOuvrage || state.settings.maitreOuvrage || 'MARCHICA MED S.A',
    betSuivi: entry.betSuivi || state.settings.betSuiviName || 'ELITE ENGINEERING',
    entreprise: entry.entreprise || state.settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L.',
    author: entry.author || state.settings.defaultAuthor || 'MOHAMED JALI',
    staffLines: (entry.staffLines || []).map((s) => ({ ...s })),
    equipmentLines: (entry.equipmentLines || []).map((e) => ({ ...e })),
    workLines: (entry.workLines || []).map((w) => ({ ...w })),
    controlLines: (entry.controlLines || []).map((c) => ({ ...c })),
    generalObservations: entry.generalObservations || '',
    photos: (entry.photos || []).map((p) => ({ ...p })),
    geoLocation: entry.geoLocation || '',
    visas: {
      titulaireName: entry.visas?.titulaireName || '',
      titulaireDate: entry.visas?.titulaireDate || entry.date,
      titulaireSignature: entry.visas?.titulaireSignature,
      moaName: entry.visas?.moaName || '',
      moaDate: entry.visas?.moaDate || '',
      moaSignature: entry.visas?.moaSignature,
    },
  });

  const [form, setForm] = useState<ReportFormState>(() => {
    if (editingEntry) return buildFromEntry(editingEntry);
    try {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft) as ReportFormState;
        if (parsed && parsed.reportNo && Array.isArray(parsed.staffLines)) {
          return initialDate ? { ...parsed, date: initialDate } : parsed;
        }
      }
    } catch {
      // ignore corrupted draft
    }
    return buildBlankState();
  });

  const [hasAutoSaved, setHasAutoSaved] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [pendingSubmitStatus, setPendingSubmitStatus] = useState<JournalReportStatus | null>(null);
  const [validationIssues, setValidationIssues] = useState<string[]>([]);

  // Collapsible sections (all open by default on desktop; user can collapse/expand each)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    general: true,
    staff: true,
    equipment: true,
    works: true,
    controls: true,
    observations: true,
    photos: true,
    visas: true,
  });

  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // Auto-save draft while typing (only for new reports to avoid overwriting saved reports prematurely)
  useEffect(() => {
    if (editingEntry) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
        setHasAutoSaved(true);
      } catch {
        // ignore quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [form, editingEntry]);

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const lotMap = useMemo(
    () => new Map(state.lots.map((l) => [l.id, l])),
    [state.lots]
  );

  const ncMap = useMemo(
    () => new Map(state.nonConformities.map((n) => [n.id, n])),
    [state.nonConformities]
  );

  // Searchable Options derived from Reference Lists & Bordereau
  const staffCategoryOptions: SearchableOption[] = useMemo(
    () =>
      refLists.staffCategories
        .filter((i) => i.visible)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({
          value: i.labelFr,
          label: lang === 'ar' ? i.labelAr : i.labelFr,
        })),
    [refLists.staffCategories, lang]
  );

  const equipmentOptions: SearchableOption[] = useMemo(
    () =>
      refLists.equipmentTypes
        .filter((i) => i.visible)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({
          value: i.labelFr,
          label: lang === 'ar' ? i.labelAr : i.labelFr,
        })),
    [refLists.equipmentTypes, lang]
  );

  const locationOptions: SearchableOption[] = useMemo(
    () =>
      refLists.locations
        .filter((i) => i.visible)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({
          value: i.labelFr,
          label: lang === 'ar' ? i.labelAr : i.labelFr,
        })),
    [refLists.locations, lang]
  );

  const controlNatureOptions: SearchableOption[] = useMemo(
    () =>
      refLists.controlNatures
        .filter((i) => i.visible)
        .sort((a, b) => a.order - b.order)
        .map((i) => ({
          value: i.labelFr,
          label: lang === 'ar' ? i.labelAr : i.labelFr,
        })),
    [refLists.controlNatures, lang]
  );

  const articlePickerOptions: SearchableOption[] = useMemo(
    () =>
      state.articles.map((a) => {
        const lot = lotMap.get(a.lotId);
        const des = lang === 'ar' ? a.designationAr : a.designationFr;
        return {
          value: a.id,
          label: `${a.prixNo} — ${des} (${a.unit})`,
          group: lot ? `${lot.code} — ${lang === 'ar' ? lot.nameAr : lot.nameFr}` : a.lotId,
        };
      }),
    [state.articles, lotMap, lang]
  );

  // Previous report lookup (most recent report excluding current editing entry)
  const previousReport = useMemo(() => {
    const candidates = state.journal
      .filter((j) => !editingEntry || j.id !== editingEntry.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    return candidates.find((c) => c.date <= form.date) || candidates[0] || null;
  }, [state.journal, editingEntry, form.date]);

  const copyStaffFromPrevious = () => {
    if (!previousReport || !previousReport.staffLines?.length) {
      addToast(t.journal.noYesterdayReport, 'warning');
      return;
    }
    setForm((prev) => ({
      ...prev,
      staffLines: previousReport.staffLines.map((s, idx) => ({
        ...s,
        id: `st-${Date.now()}-${idx}`,
      })),
    }));
    addToast(t.journal.copiedSuccess, 'info');
  };

  const copyEquipmentFromPrevious = () => {
    if (!previousReport || !previousReport.equipmentLines?.length) {
      addToast(t.journal.noYesterdayReport, 'warning');
      return;
    }
    setForm((prev) => ({
      ...prev,
      equipmentLines: previousReport.equipmentLines.map((e, idx) => ({
        ...e,
        id: `eq-${Date.now()}-${idx}`,
      })),
    }));
    addToast(t.journal.copiedSuccess, 'info');
  };

  const copyFullPreviousReport = () => {
    if (!previousReport) {
      addToast(t.journal.noYesterdayReport, 'warning');
      return;
    }
    setForm((prev) => ({
      ...prev,
      staffLines: (previousReport.staffLines || []).map((s, idx) => ({
        ...s,
        id: `st-${Date.now()}-${idx}`,
      })),
      equipmentLines: (previousReport.equipmentLines || []).map((e, idx) => ({
        ...e,
        id: `eq-${Date.now()}-${idx}`,
      })),
      workLines: (previousReport.workLines || []).map((w, idx) => ({
        ...w,
        id: `wk-${Date.now()}-${idx}`,
      })),
    }));
    addToast(t.journal.copiedSuccess, 'info');
  };

  const totalStaff = useMemo(
    () => form.staffLines.reduce((sum, s) => sum + (Number(s.count) || 0), 0),
    [form.staffLines]
  );

  const totalEquipment = useMemo(
    () => form.equipmentLines.reduce((sum, e) => sum + (Number(e.count) || 0), 0),
    [form.equipmentLines]
  );

  // Section completion tracking
  const sectionCompletion = useMemo(() => {
    const generalOk = Boolean(form.reportNo && form.date && form.weather);
    const staffOk = form.staffLines.some((s) => s.category && s.count > 0);
    const equipOk = form.equipmentLines.some((e) => e.equipment && e.count > 0);
    const worksOk = form.workLines.some((w) => w.articleId && Number(w.qty) > 0);
    const controlsObsOk =
      form.controlLines.length > 0 || form.generalObservations.trim().length > 0;
    const photosOk = form.photos.length > 0;
    const visasOk = Boolean(form.author && (form.visas.titulaireName || form.visas.moaName));
    const list = [
      { key: 'general', label: t.journal.generalInfo, done: generalOk },
      { key: 'staff', label: '1', done: staffOk },
      { key: 'equipment', label: '2', done: equipOk },
      { key: 'works', label: '3', done: worksOk },
      { key: 'controls', label: '4-5', done: controlsObsOk },
      { key: 'photos', label: t.journal.photos, done: photosOk },
      { key: 'visas', label: t.journal.sectionVisas, done: visasOk },
    ];
    const doneCount = list.filter((x) => x.done).length;
    return { list, doneCount, pct: Math.round((doneCount / list.length) * 100) };
  }, [form, t]);

  const weatherIcon = (w: WeatherType) => {
    if (w === 'ensoleille') return <Sun className="h-4 w-4 text-amber-500" />;
    if (w === 'partiellement_nuageux') return <CloudSun className="h-4 w-4 text-amber-400" />;
    if (w === 'pluie_legere' || w === 'pluvieux')
      return <CloudDrizzle className="h-4 w-4 text-sky-500" />;
    if (w === 'pluie_forte') return <CloudRain className="h-4 w-4 text-blue-600" />;
    if (w === 'vent_fort') return <Wind className="h-4 w-4 text-teal-600" />;
    if (w === 'brouillard') return <CloudFog className="h-4 w-4 text-slate-500" />;
    return <Cloud className="h-4 w-4 text-slate-500" />;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const defaultLoc =
      form.workLines.find((w) => w.location)?.location ||
      refLists.locations.find((l) => l.visible)?.labelFr ||
      '';
    const uploaded: JournalPhoto[] = [];
    for (let i = 0; i < Math.min(files.length, 6); i++) {
      try {
        const dataUrl = await compressImageFile(files[i], 820, 0.72);
        uploaded.push({
          id: `ph-${Date.now()}-${i}`,
          dataUrl,
          caption: files[i].name.replace(/\.[^.]+$/, ''),
          location: defaultLoc,
          geo: form.geoLocation || undefined,
        });
      } catch {
        // ignore invalid image
      }
    }
    setForm((prev) => ({ ...prev, photos: [...prev.photos, ...uploaded] }));
    e.target.value = '';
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
        generalObservations: p.generalObservations ? `${p.generalObservations}\n${txt}` : txt,
      }));
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  };

  const handleCreateNcFromControl = (ctrlId: string) => {
    const ctrl = form.controlLines.find((c) => c.id === ctrlId);
    if (!ctrl || ctrl.ncId) return;
    const nextCode = `NC-${String(state.nonConformities.length + 1).padStart(2, '0')}`;
    const ncId = `nc-${Date.now()}`;
    const relatedWork = form.workLines.find((w) => w.location === ctrl.location && w.articleId);
    const dueDt = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

    const newNc: NonConformity = {
      id: ncId,
      code: nextCode,
      title: `${ctrl.nature || 'Contrôle'} — ${ctrl.location || 'Chantier'}`,
      description: `Non-conformité relevée lors du rapport journalier ${form.reportNo} (${formatDateDMY(
        form.date
      )}). Réf PV: ${ctrl.pvRef || '—'}.`,
      articleId: relatedWork?.articleId,
      location: ctrl.location || 'Atalayoun',
      severity: 'majeure',
      status: 'ouverte',
      responsible: form.entreprise || state.settings.entreprise,
      openedDate: form.date,
      dueDate: dueDt,
    };
    addNonConformity(newNc);
    setForm((prev) => ({
      ...prev,
      controlLines: prev.controlLines.map((c) =>
        c.id === ctrlId ? { ...c, ncId } : c
      ),
    }));
    addToast(`${t.journal.ncCreatedToast} (${nextCode})`, 'success');
  };

  const performSave = (targetStatus: JournalReportStatus) => {
    const cleanStaff = form.staffLines.filter((s) => s.category.trim() !== '' || s.count > 0);
    const cleanEquip = form.equipmentLines.filter((e) => e.equipment.trim() !== '' || e.count > 0);
    const cleanWorks = form.workLines.filter((w) => w.articleId !== '');
    const cleanControls = form.controlLines.filter((c) => c.nature.trim() !== '');

    const weatherVal: WeatherType = form.weather || 'ensoleille';
    const tempVal = form.temperatureC.trim() !== '' ? Number(form.temperatureC) : undefined;

    const compat = buildJournalCompatFields(
      {
        staffLines: cleanStaff,
        equipmentLines: cleanEquip,
        workLines: cleanWorks,
      },
      articleMap
    );

    const payload: Omit<JournalEntry, 'id'> = {
      reportNo: form.reportNo.trim() || getNextReportNo(state.journal),
      date: form.date,
      status: targetStatus,
      weather: weatherVal,
      temperatureC: Number.isFinite(tempVal) ? tempVal : undefined,
      maitreOuvrage: form.maitreOuvrage.trim(),
      betSuivi: form.betSuivi.trim(),
      entreprise: form.entreprise.trim(),
      author: form.author,
      staffLines: cleanStaff,
      equipmentLines: cleanEquip,
      workLines: cleanWorks,
      controlLines: cleanControls,
      generalObservations: form.generalObservations.trim(),
      visas: form.visas,
      workersCount: compat.workersCount,
      equipment: compat.equipment,
      articleIds: compat.articleIds,
      worksSummary:
        compat.worksSummary || form.generalObservations.trim() || 'Rapport journalier enregistré.',
      issues: form.generalObservations.trim() || 'RAS.',
      instructions: '',
      photos: form.photos,
      geoLocation: form.geoLocation.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    if (editingEntry) {
      updateJournalEntry(editingEntry.id, payload);
    } else {
      addJournalEntry({
        id: `j-${Date.now()}`,
        ...payload,
      });
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    }

    addToast(t.app.saved);
    onClose();
  };

  const requestSave = (targetStatus: JournalReportStatus) => {
    const issues: string[] = [];
    if (!form.weather) issues.push(t.journal.validationMissingWeather);
    if (!form.workLines.some((w) => w.articleId && Number(w.qty) > 0)) {
      issues.push(t.journal.validationMissingWorks);
    }
    if (issues.length > 0) {
      setValidationIssues(issues);
      setPendingSubmitStatus(targetStatus);
      return;
    }
    performSave(targetStatus);
  };

  const discardDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasAutoSaved(false);
    setForm(buildBlankState());
  };

  const betLogo = state.settings.officeLogoDataUrl || DEFAULT_BET_LOGO_SVG;
  const moaLogo = state.settings.ownerLogoDataUrl || DEFAULT_MOA_LOGO_SVG;

  // Compute remaining market quantity per article (excluding quantities from the currently edited report so validation isn't falsely inflated)
  const existingWorkQtyInEditedEntry = useMemo(() => {
    const map = new Map<string, number>();
    if (!editingEntry) return map;
    for (const wk of editingEntry.workLines || []) {
      if (wk.articleId) {
        map.set(wk.articleId, (map.get(wk.articleId) ?? 0) + (Number(wk.qty) || 0));
      }
    }
    return map;
  }, [editingEntry]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Sticky Top Modal Header + Progress Bar */}
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 sm:px-6 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={betLogo}
                alt="BET"
                className="h-9 max-w-[90px] object-contain rounded border border-slate-200 dark:border-slate-700 bg-white p-0.5 hidden sm:block"
              />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-[#0f2942] dark:text-white truncate">
                  {t.journal.reportTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {state.settings.marcheNo} – {state.settings.projectName}
                </p>
              </div>
              <img
                src={moaLogo}
                alt="Marchica Med"
                className="h-9 max-w-[90px] object-contain rounded border border-slate-200 dark:border-slate-700 bg-white p-0.5 hidden md:block"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyFullPreviousReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/60"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t.journal.copyFromYesterday}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Section Completion Progress & Auto-save Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300 me-1">
                {t.journal.completionLabel}: <strong className="font-mono-num">{sectionCompletion.pct}%</strong>
              </span>
              {sectionCompletion.list.map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() =>
                    setOpenSections((p) => ({ ...p, [sec.key]: true }))
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${
                    sec.done
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sec.done && <Check className="h-3 w-3" />}
                  <span>{sec.label}</span>
                </button>
              ))}
            </div>

            {!editingEntry && hasAutoSaved && (
              <div className="inline-flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                <span>• {t.journal.autoSavedDraft}</span>
                <button
                  type="button"
                  onClick={discardDraft}
                  className="text-red-600 dark:text-red-400 hover:underline font-semibold"
                >
                  {t.journal.discardDraft}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Accordion Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
          {/* INFORMATIONS GÉNÉRALES */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('general')}
              className="w-full px-4 py-3 bg-[#0f2942] text-white font-bold flex items-center justify-between text-xs"
            >
              <span>{t.journal.generalInfo.toUpperCase()}</span>
              {openSections.general ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {openSections.general && (
              <div className="p-4 space-y-4 bg-white dark:bg-slate-900">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.journal.maitreOuvrage}
                    </label>
                    <input
                      value={form.maitreOuvrage}
                      onChange={(e) => setForm({ ...form, maitreOuvrage: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.journal.betSuivi}
                    </label>
                    <input
                      value={form.betSuivi}
                      onChange={(e) => setForm({ ...form, betSuivi: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.journal.entreprise}
                    </label>
                    <input
                      value={form.entreprise}
                      onChange={(e) => setForm({ ...form, entreprise: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.journal.reportNo}
                    </label>
                    <input
                      required
                      value={form.reportNo}
                      onChange={(e) => setForm({ ...form, reportNo: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.app.date}
                    </label>
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                      {t.journal.temperature}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={form.temperatureC}
                      onChange={(e) => setForm({ ...form, temperatureC: e.target.value })}
                      placeholder="24"
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                    />
                  </div>
                </div>

                {/* Weather Icon Grid */}
                <div>
                  <label className="block font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                    {t.journal.weather}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WEATHER_OPTIONS.map((opt) => {
                      const active = form.weather === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm({ ...form, weather: opt.value })}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            active
                              ? 'border-orange-600 bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-200 ring-2 ring-orange-500/20'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {weatherIcon(opt.value)}
                          <span>{(t.journal as Record<string, unknown>)[opt.value] as string}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 1. EFFECTIFS PRÉSENTS */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-visible">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 rounded-t-2xl">
              <button
                type="button"
                onClick={() => toggleSection('staff')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.staff ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionStaff}</span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-xs">
                  {totalStaff}
                </span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyStaffFromPrevious}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3 text-sky-600" />
                  <span>{t.journal.copyStaffYesterday}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenSections((p) => ({ ...p, staff: true }));
                    setForm((p) => ({
                      ...p,
                      staffLines: [
                        ...p.staffLines,
                        {
                          id: `st-${Date.now()}`,
                          category: '',
                          entreprise: p.entreprise,
                          count: 1,
                          observation: '',
                        },
                      ],
                    }));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f2942] text-white text-xs font-semibold hover:bg-[#173a5c]"
                >
                  <span>{t.journal.addLine}</span>
                </button>
              </div>
            </div>

            {openSections.staff && (
              <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
                <div className="space-y-2">
                  {form.staffLines.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                    >
                      <div className="md:col-span-4">
                        <SearchableSelect
                          value={row.category}
                          onChange={(val) =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id ? { ...r, category: val } : r
                              ),
                            }))
                          }
                          options={staffCategoryOptions}
                          placeholder={t.journal.category}
                          onAddNew={(label) => addReferenceItem('staffCategories', label)}
                          addNewPrefix={t.journal.addNewOptionPrefix}
                        />
                      </div>

                      <div className="md:col-span-3">
                        <select
                          value={row.entreprise}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id ? { ...r, entreprise: e.target.value } : r
                              ),
                            }))
                          }
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        >
                          {entreprisesList.map((ent) => (
                            <option key={ent} value={ent}>
                              {ent}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id ? { ...r, count: Math.max(0, r.count - 1) } : r
                              ),
                            }))
                          }
                          className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={row.count}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id
                                  ? { ...r, count: Math.max(0, Number(e.target.value) || 0) }
                                  : r
                              ),
                            }))
                          }
                          className="w-14 min-h-[36px] text-center font-mono-num font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id ? { ...r, count: r.count + 1 } : r
                              ),
                            }))
                          }
                          className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="md:col-span-2">
                        <input
                          value={row.observation}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.map((r) =>
                                r.id === row.id ? { ...r, observation: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder={t.app.notes}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              staffLines: p.staffLines.filter((r) => r.id !== row.id),
                            }))
                          }
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title={t.app.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Auto TOTAL + BET Reminder */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-slate-100">
                  <span>
                    {t.journal.totalRow}:{' '}
                    <span className="font-mono-num text-sm text-[#0f2942] dark:text-sky-300 ms-1">
                      {totalStaff}
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-orange-700 dark:text-orange-300">
                    {t.journal.betReminder}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* 2. ENGINS ET MATÉRIEL */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-visible">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 rounded-t-2xl">
              <button
                type="button"
                onClick={() => toggleSection('equipment')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.equipment ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionEquipment}</span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-xs">
                  {totalEquipment}
                </span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyEquipmentFromPrevious}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3 text-sky-600" />
                  <span>{t.journal.copyEquipmentYesterday}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenSections((p) => ({ ...p, equipment: true }));
                    setForm((p) => ({
                      ...p,
                      equipmentLines: [
                        ...p.equipmentLines,
                        {
                          id: `eq-${Date.now()}`,
                          equipment: '',
                          entreprise: p.entreprise,
                          count: 1,
                          observation: '',
                        },
                      ],
                    }));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f2942] text-white text-xs font-semibold hover:bg-[#173a5c]"
                >
                  <span>{t.journal.addLine}</span>
                </button>
              </div>
            </div>

            {openSections.equipment && (
              <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
                <div className="space-y-2">
                  {form.equipmentLines.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                    >
                      <div className="md:col-span-4">
                        <SearchableSelect
                          value={row.equipment}
                          onChange={(val) =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id ? { ...r, equipment: val } : r
                              ),
                            }))
                          }
                          options={equipmentOptions}
                          placeholder={t.journal.enginLabel}
                          onAddNew={(label) => addReferenceItem('equipmentTypes', label)}
                          addNewPrefix={t.journal.addNewOptionPrefix}
                        />
                      </div>

                      <div className="md:col-span-3">
                        <select
                          value={row.entreprise}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id ? { ...r, entreprise: e.target.value } : r
                              ),
                            }))
                          }
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        >
                          {entreprisesList.map((ent) => (
                            <option key={ent} value={ent}>
                              {ent}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id ? { ...r, count: Math.max(0, r.count - 1) } : r
                              ),
                            }))
                          }
                          className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={row.count}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id
                                  ? { ...r, count: Math.max(0, Number(e.target.value) || 0) }
                                  : r
                              ),
                            }))
                          }
                          className="w-14 min-h-[36px] text-center font-mono-num font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id ? { ...r, count: r.count + 1 } : r
                              ),
                            }))
                          }
                          className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="md:col-span-2">
                        <input
                          value={row.observation}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.map((r) =>
                                r.id === row.id ? { ...r, observation: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder={t.app.notes}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              equipmentLines: p.equipmentLines.filter((r) => r.id !== row.id),
                            }))
                          }
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title={t.app.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-slate-100">
                  {t.journal.totalRow}:{' '}
                  <span className="font-mono-num text-sm text-[#0f2942] dark:text-sky-300 ms-1">
                    {totalEquipment}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* 3. TRAVAUX EXÉCUTÉS */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-visible">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 rounded-t-2xl">
              <button
                type="button"
                onClick={() => toggleSection('works')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.works ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionWorks}</span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-xs">
                  {form.workLines.filter((w) => w.articleId).length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenSections((p) => ({ ...p, works: true }));
                  setForm((p) => ({
                    ...p,
                    workLines: [
                      ...p.workLines,
                      {
                        id: `wk-${Date.now()}`,
                        articleId: state.articles[0]?.id || '',
                        location: refLists.locations.find((l) => l.visible)?.labelFr || 'Voie 6-5',
                        pkStart: '',
                        pkEnd: '',
                        qty: 0,
                        observation: 'En cours',
                      },
                    ],
                  }));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
              >
                <span>{t.journal.addLine}</span>
              </button>
            </div>

            {openSections.works && (
              <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
                {form.workLines.map((row) => {
                  const art = articleMap.get(row.articleId);
                  const priorQtyOnArticle =
                    (art?.qtyRealized ?? 0) - (existingWorkQtyInEditedEntry.get(row.articleId) ?? 0);
                  const remaining = Math.max(0, (art?.qtyMarket ?? 0) - priorQtyOnArticle);
                  const formSameArticleQty = form.workLines
                    .filter((w) => w.articleId === row.articleId)
                    .reduce((s, w) => s + (Number(w.qty) || 0), 0);
                  const isOverrun = Boolean(art && art.qtyMarket > 0 && formSameArticleQty > remaining);

                  return (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
                        {/* N° Prix grouped picker */}
                        <div className="lg:col-span-5">
                          <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                            {t.bordereau.prixNo} ({state.articles.length})
                          </label>
                          <SearchableSelect
                            value={row.articleId}
                            onChange={(val) =>
                              setForm((p) => ({
                                ...p,
                                workLines: p.workLines.map((r) =>
                                  r.id === row.id ? { ...r, articleId: val } : r
                                ),
                              }))
                            }
                            options={articlePickerOptions}
                            placeholder={t.journal.prixPickerPlaceholder}
                          />
                          {art && (
                            <div className="mt-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
                              <span className="truncate font-medium">
                                {lang === 'ar' ? art.designationAr : art.designationFr}
                              </span>
                              <span className="font-mono-num font-bold text-sky-700 dark:text-sky-300 shrink-0">
                                {art.unit} · {t.journal.remainingMarket}:{' '}
                                {formatMoroccanNumber(remaining, 2)}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Localisation + PK */}
                        <div className="lg:col-span-3">
                          <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                            {t.journal.localisationLabel}
                          </label>
                          <SearchableSelect
                            value={row.location}
                            onChange={(val) =>
                              setForm((p) => ({
                                ...p,
                                workLines: p.workLines.map((r) =>
                                  r.id === row.id ? { ...r, location: val } : r
                                ),
                              }))
                            }
                            options={locationOptions}
                            placeholder={t.journal.localisationLabel}
                            onAddNew={(label) => addReferenceItem('locations', label)}
                            addNewPrefix={t.journal.addNewOptionPrefix}
                          />
                          <div className="grid grid-cols-2 gap-1.5 mt-1">
                            <input
                              value={row.pkStart || ''}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  workLines: p.workLines.map((r) =>
                                    r.id === row.id ? { ...r, pkStart: e.target.value } : r
                                  ),
                                }))
                              }
                              placeholder={t.journal.pkStart}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num"
                            />
                            <input
                              value={row.pkEnd || ''}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  workLines: p.workLines.map((r) =>
                                    r.id === row.id ? { ...r, pkEnd: e.target.value } : r
                                  ),
                                }))
                              }
                              placeholder={t.journal.pkEnd}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num"
                            />
                          </div>
                        </div>

                        {/* Qté du jour */}
                        <div className="lg:col-span-2">
                          <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                            {t.journal.qtyDay} {art ? `(${art.unit})` : ''}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.qty || ''}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                workLines: p.workLines.map((r) =>
                                  r.id === row.id ? { ...r, qty: Number(e.target.value) || 0 } : r
                                ),
                              }))
                            }
                            className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-800 font-mono-num font-bold ${
                              isOverrun
                                ? 'border-red-500 text-red-700 dark:text-red-400'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          />
                          {isOverrun && (
                            <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              <span>{t.journal.overrunWarning}</span>
                            </div>
                          )}
                        </div>

                        {/* Actions: Duplicate & Delete */}
                        <div className="lg:col-span-2 flex items-center justify-end gap-1.5 lg:pt-6">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                workLines: [
                                  ...p.workLines,
                                  {
                                    ...row,
                                    id: `wk-${Date.now()}-dup`,
                                  },
                                ],
                              }))
                            }
                            title={t.journal.duplicateLine}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 text-xs font-semibold"
                          >
                            <Files className="h-3.5 w-3.5 text-sky-600" />
                            <span className="hidden xl:inline">{t.journal.duplicateLine}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                workLines: p.workLines.filter((r) => r.id !== row.id),
                              }))
                            }
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            title={t.app.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Observation + Quick Chips */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          value={row.observation}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              workLines: p.workLines.map((r) =>
                                r.id === row.id ? { ...r, observation: e.target.value } : r
                              ),
                            }))
                          }
                          placeholder={t.app.notes}
                          className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        />
                        <div className="flex flex-wrap items-center gap-1">
                          {WORK_OBSERVATION_CHIPS.map((chip) => {
                            const chipText = lang === 'ar' ? chip.ar : chip.fr;
                            return (
                              <button
                                key={chip.id}
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({
                                    ...p,
                                    workLines: p.workLines.map((r) =>
                                      r.id === row.id ? { ...r, observation: chipText } : r
                                    ),
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                                  row.observation === chipText
                                    ? 'bg-[#0f2942] text-white border-[#0f2942]'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                {chipText}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. CONTRÔLES, ESSAIS ET RÉCEPTIONS */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-visible">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2 rounded-t-2xl">
              <button
                type="button"
                onClick={() => toggleSection('controls')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.controls ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionControls}</span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-xs">
                  {form.controlLines.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenSections((p) => ({ ...p, controls: true }));
                  setForm((p) => ({
                    ...p,
                    controlLines: [
                      ...p.controlLines,
                      {
                        id: `ct-${Date.now()}`,
                        nature: '',
                        location:
                          p.workLines.find((w) => w.location)?.location ||
                          refLists.locations.find((l) => l.visible)?.labelFr ||
                          '',
                        pvRef: '',
                        performedBy: 'laboratoire',
                        result: 'conforme',
                      },
                    ],
                  }));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f2942] text-white text-xs font-semibold hover:bg-[#173a5c]"
              >
                <span>{t.journal.addLine}</span>
              </button>
            </div>

            {openSections.controls && (
              <div className="p-4 space-y-2.5 bg-white dark:bg-slate-900">
                {form.controlLines.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400 text-center py-2">
                    —
                  </p>
                ) : (
                  form.controlLines.map((ctrl) => {
                    const linkedNc = ctrl.ncId ? ncMap.get(ctrl.ncId) : undefined;
                    return (
                      <div
                        key={ctrl.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                      >
                        <div className="md:col-span-3">
                          <SearchableSelect
                            value={ctrl.nature}
                            onChange={(val) =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.map((r) =>
                                  r.id === ctrl.id ? { ...r, nature: val } : r
                                ),
                              }))
                            }
                            options={controlNatureOptions}
                            placeholder={t.journal.controlNature}
                            onAddNew={(label) => addReferenceItem('controlNatures', label)}
                            addNewPrefix={t.journal.addNewOptionPrefix}
                          />
                        </div>

                        <div className="md:col-span-3">
                          <SearchableSelect
                            value={ctrl.location}
                            onChange={(val) =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.map((r) =>
                                  r.id === ctrl.id ? { ...r, location: val } : r
                                ),
                              }))
                            }
                            options={locationOptions}
                            placeholder={t.journal.controlOuvrage}
                            onAddNew={(label) => addReferenceItem('locations', label)}
                            addNewPrefix={t.journal.addNewOptionPrefix}
                          />
                        </div>

                        <div className="md:col-span-2">
                          <input
                            value={ctrl.pvRef}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.map((r) =>
                                  r.id === ctrl.id ? { ...r, pvRef: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder={t.journal.controlPvRef}
                            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <select
                            value={ctrl.performedBy}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.map((r) =>
                                  r.id === ctrl.id
                                    ? { ...r, performedBy: e.target.value as ControlPerformedBy }
                                    : r
                                ),
                              }))
                            }
                            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          >
                            <option value="laboratoire">{t.journal.performedByOptions.laboratoire}</option>
                            <option value="topographe">{t.journal.performedByOptions.topographe}</option>
                            <option value="entreprise">{t.journal.performedByOptions.entreprise}</option>
                            <option value="bet_elite">{t.journal.performedByOptions.bet_elite}</option>
                            <option value="moa">{t.journal.performedByOptions.moa}</option>
                          </select>
                        </div>

                        <div className="md:col-span-2 flex items-center gap-1.5">
                          <select
                            value={ctrl.result}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.map((r) =>
                                  r.id === ctrl.id
                                    ? { ...r, result: e.target.value as ControlResult }
                                    : r
                                ),
                              }))
                            }
                            className={`flex-1 min-h-[38px] px-2 py-1.5 rounded-xl border font-semibold ${
                              ctrl.result === 'non_conforme'
                                ? 'border-red-400 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                                : ctrl.result === 'conforme'
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                            }`}
                          >
                            <option value="conforme">{t.statuses.conforme}</option>
                            <option value="non_conforme">{t.statuses.non_conforme}</option>
                            <option value="en_attente">{t.statuses.en_attente}</option>
                            <option value="a_refaire">{t.statuses.a_refaire}</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                controlLines: p.controlLines.filter((r) => r.id !== ctrl.id),
                              }))
                            }
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600"
                            title={t.app.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {ctrl.result === 'non_conforme' && (
                          <div className="md:col-span-12 flex items-center justify-between gap-2 pt-1.5 border-t border-red-200/60 dark:border-red-900/50">
                            {linkedNc ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>
                                  {t.journal.ncLinkedLabel}: {linkedNc.code}
                                </span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCreateNcFromControl(ctrl.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                                <span>{t.journal.createNcOneClick}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>

          {/* 5. OBSERVATIONS GÉNÉRALES */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleSection('observations')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.observations ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionObservations}</span>
              </button>
              <button
                type="button"
                onClick={handleVoiceNote}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  isListening
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>{isListening ? t.journal.listening : t.journal.voiceNote}</span>
              </button>
            </div>

            {openSections.observations && (
              <div className="p-4 space-y-2.5 bg-white dark:bg-slate-900">
                <div className="flex flex-wrap gap-1.5">
                  {GENERAL_OBS_CHIPS.map((chip) => {
                    const txt = lang === 'ar' ? chip.ar : chip.fr;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            generalObservations: p.generalObservations
                              ? `${p.generalObservations}\n• ${txt}`
                              : `• ${txt}`,
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        + {txt}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={form.generalObservations}
                  onChange={(e) => setForm({ ...form, generalObservations: e.target.value })}
                  placeholder={t.journal.observationsPlaceholder}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 leading-relaxed"
                />
              </div>
            )}
          </section>

          {/* ANNEXE – PHOTOS DU JOUR */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleSection('photos')}
                className="flex items-center gap-2 font-bold text-[#0f2942] dark:text-white"
              >
                {openSections.photos ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{t.journal.sectionPhotos}</span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-num text-xs">
                  {form.photos.length}
                </span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGeotag}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-200"
                >
                  <MapPin className="h-3.5 w-3.5 text-sky-600" />
                  <span>{form.geoLocation || t.journal.geotag}</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f2942] text-white cursor-pointer hover:bg-[#173a5c] font-semibold">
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
              </div>
            </div>

            {openSections.photos && (
              <div className="p-4 bg-white dark:bg-slate-900">
                {form.photos.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-2">
                    {t.journal.noPhotosFound}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {form.photos.map((ph) => (
                      <div
                        key={ph.id}
                        className="relative flex flex-col gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40"
                      >
                        <div className="relative">
                          <img
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-36 w-full object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                photos: p.photos.filter((x) => x.id !== ph.id),
                              }))
                            }
                            className="absolute top-2 end-2 p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-red-600"
                            title={t.app.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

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
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={ph.location || ''}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                photos: p.photos.map((x) =>
                                  x.id === ph.id ? { ...x, location: e.target.value } : x
                                ),
                              }))
                            }
                            className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          >
                            <option value="">{t.journal.localisationLabel}</option>
                            {locationOptions.map((loc) => (
                              <option key={loc.value} value={loc.value}>
                                {loc.label}
                              </option>
                            ))}
                          </select>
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
                            className="px-2 py-1.5 text-xs font-mono-num rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* VISAS ET SIGNATURES */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('visas')}
              className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-800/80 font-bold text-[#0f2942] dark:text-white flex items-center justify-between text-xs"
            >
              <span>{t.journal.sectionVisas}</span>
              {openSections.visas ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {openSections.visas && (
              <div className="p-4 space-y-4 bg-white dark:bg-slate-900">
                <div className="max-w-xs">
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                    {t.journal.authorLabel}
                  </label>
                  <select
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                  >
                    {usersList.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Responsable Titulaire sur site */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                    <div className="font-bold text-[#0f2942] dark:text-white">
                      {t.journal.visaTitulaire}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold mb-1">{t.journal.visaName}</label>
                        <input
                          value={form.visas.titulaireName}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              visas: { ...form.visas, titulaireName: e.target.value },
                            })
                          }
                          placeholder="M. Bennani"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t.journal.visaDate}</label>
                        <input
                          type="date"
                          value={form.visas.titulaireDate}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              visas: { ...form.visas, titulaireDate: e.target.value },
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                        />
                      </div>
                    </div>
                    <SignaturePad
                      value={form.visas.titulaireSignature}
                      onChange={(dataUrl) =>
                        setForm((p) => ({
                          ...p,
                          visas: { ...p.visas, titulaireSignature: dataUrl },
                        }))
                      }
                    />
                  </div>

                  {/* Maître d'ouvrage */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                    <div className="font-bold text-[#0f2942] dark:text-white">
                      {t.journal.visaMoa}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold mb-1">{t.journal.visaName}</label>
                        <input
                          value={form.visas.moaName}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              visas: { ...form.visas, moaName: e.target.value },
                            })
                          }
                          placeholder="M. Karimi"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t.journal.visaDate}</label>
                        <input
                          type="date"
                          value={form.visas.moaDate}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              visas: { ...form.visas, moaDate: e.target.value },
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                        />
                      </div>
                    </div>
                    <SignaturePad
                      value={form.visas.moaSignature}
                      onChange={(dataUrl) =>
                        setForm((p) => ({
                          ...p,
                          visas: { ...p.visas, moaSignature: dataUrl },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Validation Warning Banner (if user attempts save without weather/works) */}
        {pendingSubmitStatus && validationIssues.length > 0 && (
          <div className="shrink-0 mx-4 sm:mx-6 mb-2 p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{t.journal.validationWarningTitle}</div>
                <ul className="list-disc ms-4">
                  {validationIssues.map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingSubmitStatus(null);
                  setValidationIssues([]);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {t.app.cancel}
              </button>
              <button
                type="button"
                onClick={() => performSave(pendingSubmitStatus)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700"
              >
                {t.journal.saveAnyway}
              </button>
            </div>
          </div>
        )}

        {/* Sticky Footer Save Actions (Brouillon -> Finalisé -> Signé) */}
        <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {t.app.cancel}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => performSave('brouillon')}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100"
            >
              {t.journal.saveDraftBtn}
            </button>
            <button
              type="button"
              onClick={() => requestSave('finalise')}
              className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold hover:bg-orange-700"
            >
              {t.journal.saveFinalizeBtn}
            </button>
            <button
              type="button"
              onClick={() => requestSave('signe')}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
            >
              {t.journal.saveSignBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
