import React, { useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { compressImageFile } from '../lib/exporters';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { Language, Theme } from '../types/vrd';

export const SettingsPage: React.FC = () => {
  const {
    state,
    updateSettings,
    exportProjectJSON,
    importProjectJSON,
    resetDemoData,
    setLang,
    setTheme,
    addToast,
  } = useProject();
  const { t } = useI18n();

  const [officeName, setOfficeName] = useState(state.settings.officeName);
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
  const [recalcDates, setRecalcDates] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const osChanged = osDate !== state.settings.osDate || durationMonths !== state.settings.durationMonths;
    updateSettings(
      {
        officeName: officeName.trim() || 'Elite Études',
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 256, 0.85);
    updateSettings({ officeLogoDataUrl: dataUrl });
    addToast(t.app.saved);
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

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-xs"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
          {t.settings.title}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              {t.settings.officeLogo}
            </label>
            <div className="flex items-center gap-3">
              {state.settings.officeLogoDataUrl && (
                <div className="flex items-center gap-1.5">
                  <img
                    src={state.settings.officeLogoDataUrl}
                    alt="Logo"
                    className="h-9 w-9 rounded-xl object-cover border border-slate-200"
                  />
                  <ConfirmDeleteButton
                    onConfirm={() => {
                      updateSettings({ officeLogoDataUrl: undefined });
                      addToast(t.app.deleted, 'info');
                    }}
                  />
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                <span>{t.app.import}</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>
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
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">{t.settings.tvaRate}</label>
            <input
              type="number"
              value={tvaPct}
              onChange={(e) => setTvaPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">{t.settings.retenueRate}</label>
            <input
              type="number"
              value={retPct}
              onChange={(e) => setRetPct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">{t.settings.retenueCap}</label>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Langue / اللغة</label>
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
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Thème / المظهر</label>
            <select
              value={defaultTheme}
              onChange={(e) => setDefaultTheme(e.target.value as Theme)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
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

      {/* JSON Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {t.settings.backupSection}
        </h3>

        <div className="flex flex-wrap items-center gap-3">
          <button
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
