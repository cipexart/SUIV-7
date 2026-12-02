import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  ListChecks,
  Plus,
  RotateCcw,
  Save,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import {
  createDefaultReferenceLists,
  DEFAULT_BET_LOGO_SVG,
  DEFAULT_MOA_LOGO_SVG,
} from '../data/journalDefaults';
import { compressImageFile } from '../lib/exporters';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { Language, ReferenceListKey, Theme } from '../types/vrd';

export const SettingsPage: React.FC = () => {
  const {
    state,
    updateSettings,
    updateReferenceLists,
    resetReferenceLists,
    exportProjectJSON,
    importProjectJSON,
    resetDemoData,
    setLang,
    setTheme,
    addToast,
  } = useProject();
  const { lang, t } = useI18n();

  const [officeName, setOfficeName] = useState(state.settings.officeName);
  const [betSuiviName, setBetSuiviName] = useState(
    state.settings.betSuiviName || 'ELITE ENGINEERING'
  );
  const [entreprise, setEntreprise] = useState(
    state.settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L.'
  );
  const [projectName, setProjectName] = useState(state.settings.projectName);
  const [osDate, setOsDate] = useState(state.settings.osDate);
  const [durationMonths, setDurationMonths] = useState(state.settings.durationMonths);
  const [tvaPct, setTvaPct] = useState(Math.round(state.settings.tvaRate * 100));
  const [retPct, setRetPct] = useState(Math.round(state.settings.retenueGarantieRate * 100));
  const [retCapPct, setRetCapPct] = useState(
    Math.round(state.settings.retenueGarantieCapRate * 100)
  );
  const [delayThresholdPct, setDelayThresholdPct] = useState(
    state.settings.delayThresholdPct ?? 10
  );
  const [defaultLang, setDefaultLang] = useState<Language>(state.settings.defaultLang);
  const [defaultTheme, setDefaultTheme] = useState<Theme>(state.settings.defaultTheme);
  const [defaultAuthor, setDefaultAuthor] = useState(
    state.settings.defaultAuthor || 'MOHAMED JALI'
  );
  const [recalcDates, setRecalcDates] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  // Subcontractors & Users inline inputs
  const [newSubcontractor, setNewSubcontractor] = useState('');
  const [newUser, setNewUser] = useState('');

  // Reference lists manager state
  const [activeRefTab, setActiveRefTab] = useState<ReferenceListKey>('locations');
  const [newRefFr, setNewRefFr] = useState('');
  const [newRefAr, setNewRefAr] = useState('');
  const [confirmRefReset, setConfirmRefReset] = useState(false);

  const subcontractors = state.settings.subcontractors || [
    'TAFILALET TRAVAUX S.A.R.L.',
  ];
  const users = state.settings.users || ['MOHAMED JALI'];

  const refLists = useMemo(
    () => state.referenceLists || createDefaultReferenceLists(),
    [state.referenceLists]
  );
  const activeRefItems = refLists[activeRefTab] || [];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const osChanged =
      osDate !== state.settings.osDate || durationMonths !== state.settings.durationMonths;
    updateSettings(
      {
        officeName: officeName.trim() || 'Elite Études',
        betSuiviName: betSuiviName.trim() || 'ELITE ENGINEERING',
        entreprise: entreprise.trim() || 'TAFILALET TRAVAUX S.A.R.L.',
        defaultAuthor: defaultAuthor.trim() || 'MOHAMED JALI',
        projectName: projectName.trim(),
        osDate,
        durationMonths: Math.max(1, Number(durationMonths) || 16),
        tvaRate: (Number(tvaPct) || 20) / 100,
        retenueGarantieRate: (Number(retPct) || 10) / 100,
        retenueGarantieCapRate: (Number(retCapPct) || 7) / 100,
        delayThresholdPct: Math.max(1, Math.min(50, Number(delayThresholdPct) || 10)),
        defaultLang,
        defaultTheme,
      },
      osChanged && recalcDates
    );
    setLang(defaultLang);
    setTheme(defaultTheme);
    addToast(t.app.saved);
  };

  const handleBetLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 256, 0.85);
    updateSettings({ officeLogoDataUrl: dataUrl });
    addToast(t.app.saved);
  };

  const handleOwnerLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 256, 0.85);
    updateSettings({ ownerLogoDataUrl: dataUrl });
    addToast(t.app.saved);
  };

  const handleAddSubcontractor = () => {
    const val = newSubcontractor.trim();
    if (!val) return;
    if (!subcontractors.includes(val)) {
      updateSettings({ subcontractors: [...subcontractors, val] });
      addToast(t.app.saved);
    }
    setNewSubcontractor('');
  };

  const handleRemoveSubcontractor = (name: string) => {
    if (subcontractors.length <= 1) return;
    updateSettings({ subcontractors: subcontractors.filter((s) => s !== name) });
    addToast(t.app.deleted, 'info');
  };

  const handleAddUser = () => {
    const val = newUser.trim();
    if (!val) return;
    if (!users.includes(val)) {
      updateSettings({ users: [...users, val] });
      addToast(t.app.saved);
    }
    setNewUser('');
  };

  const handleRemoveUser = (name: string) => {
    if (users.length <= 1) return;
    const next = users.filter((u) => u !== name);
    updateSettings({
      users: next,
      defaultAuthor: defaultAuthor === name ? next[0] : defaultAuthor,
    });
    if (defaultAuthor === name) setDefaultAuthor(next[0]);
    addToast(t.app.deleted, 'info');
  };

  // Reference list operations
  const handleAddRefItem = (e: React.FormEvent) => {
    e.preventDefault();
    const fr = newRefFr.trim();
    if (!fr) return;
    const ar = newRefAr.trim() || fr;
    const next = [
      ...activeRefItems,
      {
        id: `ref-${Date.now()}`,
        labelFr: fr,
        labelAr: ar,
        visible: true,
        order: activeRefItems.length + 1,
      },
    ];
    updateReferenceLists(activeRefTab, next);
    setNewRefFr('');
    setNewRefAr('');
    addToast(t.app.saved);
  };

  const handleUpdateRefItem = (id: string, patch: { labelFr?: string; labelAr?: string; visible?: boolean }) => {
    const next = activeRefItems.map((it) => (it.id === id ? { ...it, ...patch } : it));
    updateReferenceLists(activeRefTab, next);
  };

  const handleMoveRefItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activeRefItems.length) return;
    const copy = [...activeRefItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateReferenceLists(
      activeRefTab,
      copy.map((it, idx) => ({ ...it, order: idx + 1 }))
    );
  };

  const handleDeleteRefItem = (id: string) => {
    updateReferenceLists(
      activeRefTab,
      activeRefItems
        .filter((it) => it.id !== id)
        .map((it, idx) => ({ ...it, order: idx + 1 }))
    );
    addToast(t.app.deleted, 'info');
  };

  const handleExportJson = () => {
    const json = exportProjectJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sauvegarde_VRD_Atalayoun_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importProjectJSON(String(reader.result));
      addToast(ok ? t.app.saved : 'Fichier JSON invalide', ok ? 'success' : 'error');
    };
    reader.readAsText(file);
  };

  const refTabs: { key: ReferenceListKey; label: string }[] = [
    { key: 'locations', label: t.settings.refTabs.locations },
    { key: 'staffCategories', label: t.settings.refTabs.staffCategories },
    { key: 'equipmentTypes', label: t.settings.refTabs.equipmentTypes },
    { key: 'controlNatures', label: t.settings.refTabs.controlNatures },
  ];

  return (
    <div className="space-y-6 animate-page-in max-w-4xl">
      {/* Visible Demo Data Badge + Reset Control */}
      <section className="rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/35 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/70 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-900 dark:text-amber-200">
            <span className="h-2 w-2 rounded-full bg-amber-600 dark:bg-amber-400" />
            <span>{t.settings.demoBadge}</span>
          </span>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            {t.settings.demoBannerDesc}
          </p>
        </div>

        <div className="shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-xs font-bold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors shadow-xs"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.settings.resetShort}</span>
            </button>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 text-xs">
              <span className="text-red-700 dark:text-red-300 font-semibold">
                {t.app.demoResetConfirm}
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                  addToast(t.app.saved);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
              >
                {t.app.cancel}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Main Project Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
          {t.settings.title}
        </h2>

        {/* Logos Row: BET & Marchica Med */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
              {t.settings.officeLogo}
            </label>
            <div className="flex items-center gap-3">
              <img
                src={state.settings.officeLogoDataUrl || DEFAULT_BET_LOGO_SVG}
                alt="BET Logo"
                className="h-11 w-20 rounded-xl object-contain bg-slate-50 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                <span>{t.app.import}</span>
                <input type="file" accept="image/*" onChange={handleBetLogoUpload} className="hidden" />
              </label>
              {state.settings.officeLogoDataUrl && (
                <ConfirmDeleteButton
                  onConfirm={() => {
                    updateSettings({ officeLogoDataUrl: undefined });
                    addToast(t.app.deleted, 'info');
                  }}
                />
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
              {t.settings.ownerLogo}
            </label>
            <div className="flex items-center gap-3">
              <img
                src={state.settings.ownerLogoDataUrl || DEFAULT_MOA_LOGO_SVG}
                alt="Marchica Med Logo"
                className="h-11 w-20 rounded-xl object-contain bg-slate-50 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                <span>{t.app.import}</span>
                <input type="file" accept="image/*" onChange={handleOwnerLogoUpload} className="hidden" />
              </label>
              {state.settings.ownerLogoDataUrl && (
                <ConfirmDeleteButton
                  onConfirm={() => {
                    updateSettings({ ownerLogoDataUrl: undefined });
                    addToast(t.app.deleted, 'info');
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Stakeholders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.officeName}
            </label>
            <input
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.betSuiviLabel}
            </label>
            <input
              value={betSuiviName}
              onChange={(e) => setBetSuiviName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.entrepriseLabel}
            </label>
            <input
              value={entreprise}
              onChange={(e) => setEntreprise(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
            {t.settings.projectName}
          </label>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.osDate}
            </label>
            <input
              type="date"
              value={osDate}
              onChange={(e) => setOsDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.settings.osHint}</p>
            <label className="inline-flex items-center gap-2 mt-2 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={recalcDates}
                onChange={(e) => setRecalcDates(e.target.checked)}
              />
              <span>{t.gantt.autoGenerate}</span>
            </label>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.durationMonths}
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={durationMonths}
              onChange={(e) => setDurationMonths(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.tvaRate}
            </label>
            <input
              type="number"
              value={tvaPct}
              onChange={(e) => setTvaPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.retenueRate}
            </label>
            <input
              type="number"
              value={retPct}
              onChange={(e) => setRetPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.retenueCap}
            </label>
            <input
              type="number"
              value={retCapPct}
              onChange={(e) => setRetCapPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.delayThreshold}
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={delayThresholdPct}
              onChange={(e) => setDelayThresholdPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 -mt-2">
          {t.settings.delayThresholdHint}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              Langue / اللغة
            </label>
            <select
              value={defaultLang}
              onChange={(e) => setDefaultLang(e.target.value as Language)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="fr">Français (LTR)</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              Thème / المظهر
            </label>
            <select
              value={defaultTheme}
              onChange={(e) => setDefaultTheme(e.target.value as Theme)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.defaultAuthorLabel}
            </label>
            <select
              value={defaultAuthor}
              onChange={(e) => setDefaultAuthor(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {users.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0f2942] text-white font-semibold hover:bg-[#173a5c]"
          >
            <Save className="h-4 w-4" />
            <span>{t.app.save}</span>
          </button>
        </div>
      </form>

      {/* Subcontractors & Journal Users Management */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Subcontractors */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-600" />
              <span>{t.settings.subcontractorsTitle}</span>
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubcontractor}
                onChange={(e) => setNewSubcontractor(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubcontractor();
                  }
                }}
                placeholder="Ex: HYDRO CANAL S.A.R.L."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddSubcontractor}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0f2942] text-white font-semibold hover:bg-[#173a5c]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.app.add}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {subcontractors.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  <span>{sub}</span>
                  {subcontractors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSubcontractor(sub)}
                      className="text-slate-500 hover:text-red-600"
                      title={t.app.delete}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>

          {/* Journal Authors / Users */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-orange-600" />
              <span>{t.settings.usersTitle}</span>
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddUser();
                  }
                }}
                placeholder="Ex: KARIM BENALI"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddUser}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0f2942] text-white font-semibold hover:bg-[#173a5c]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.app.add}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {users.map((u) => (
                <span
                  key={u}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold"
                >
                  <span>{u}</span>
                  {users.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUser(u)}
                      className="text-slate-500 hover:text-red-600"
                      title={t.app.delete}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Reference Lists Manager */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-sky-600" />
              <span>{t.settings.refListsTitle}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {t.settings.refListsDesc}
            </p>
          </div>

          <div>
            {!confirmRefReset ? (
              <button
                type="button"
                onClick={() => setConfirmRefReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.settings.restoreDefaults}</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 p-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40">
                <button
                  type="button"
                  onClick={() => {
                    resetReferenceLists();
                    setConfirmRefReset(false);
                    addToast(t.app.saved);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRefReset(false)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                >
                  {t.app.cancel}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4 Category Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {refTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveRefTab(tab.key)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeRefTab === tab.key
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label} ({(refLists[tab.key] || []).length})
            </button>
          ))}
        </div>

        {/* Add Bilingual Reference Item */}
        <form onSubmit={handleAddRefItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-5">
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.labelFr}
            </label>
            <input
              required
              value={newRefFr}
              onChange={(e) => setNewRefFr(e.target.value)}
              placeholder="Ex: Voie 7-2..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              {t.settings.labelAr}
            </label>
            <input
              dir="rtl"
              value={newRefAr}
              onChange={(e) => setNewRefAr(e.target.value)}
              placeholder="مثال: الطريق 7-2..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.app.add}</span>
            </button>
          </div>
        </form>

        {/* Editable Items Table */}
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-200">
                <th className="py-2 px-3 text-center w-12">#</th>
                <th className="py-2 px-3 text-start">{t.settings.labelFr}</th>
                <th className="py-2 px-3 text-start">{t.settings.labelAr}</th>
                <th className="py-2 px-3 text-end w-36">{t.app.actions}</th>
              </tr>
            </thead>
            <tbody>
              {activeRefItems.map((item, idx) => (
                <tr
                  key={item.id}
                  className={`border-b border-slate-100 dark:border-slate-800/70 ${
                    !item.visible ? 'opacity-60 bg-slate-50/70 dark:bg-slate-900/50' : ''
                  }`}
                >
                  <td className="py-2 px-3 text-center font-mono-num font-bold text-slate-700 dark:text-slate-300">
                    {idx + 1}
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      value={item.labelFr}
                      onChange={(e) => handleUpdateRefItem(item.id, { labelFr: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-sky-500 bg-transparent text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      dir="rtl"
                      value={item.labelAr}
                      onChange={(e) => handleUpdateRefItem(item.id, { labelAr: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-sky-500 bg-transparent text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-2 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveRefItem(idx, -1)}
                        className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        title={lang === 'ar' ? 'أعلى' : 'Monter'}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeRefItems.length - 1}
                        onClick={() => handleMoveRefItem(idx, 1)}
                        className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        title={lang === 'ar' ? 'أسفل' : 'Descendre'}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateRefItem(item.id, { visible: !item.visible })}
                        className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title={item.visible ? t.settings.hideItem : t.settings.showItem}
                      >
                        {item.visible ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                        )}
                      </button>
                      <ConfirmDeleteButton onConfirm={() => handleDeleteRefItem(item.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* JSON Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {t.settings.backupSection}
        </h3>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4 text-sky-600" />
            <span>{t.settings.exportJson}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="h-4 w-4 text-emerald-600" />
            <span>{t.settings.importJson}</span>
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>
      </section>
    </div>
  );
};
