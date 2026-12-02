import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Pencil,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { computeDecompteForAttachement } from '../lib/calculations';
import {
  formatCurrencyDH,
  formatDateDMY,
  formatMoroccanNumber,
  getTodayISO,
} from '../lib/formatters';
import { exportAttachementToExcel } from '../lib/exporters';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { Attachement, AttachementLine, AttachementStatus } from '../types/vrd';

export const AttachementsPage: React.FC = () => {
  const {
    state,
    navigationTarget,
    clearNavigationTarget,
    addAttachement,
    updateAttachement,
    deleteAttachement,
    addToast,
  } = useProject();
  const { lang, t, isRTL } = useI18n();

  const [statusFilter, setStatusFilter] = useState<'all' | AttachementStatus>('all');
  const [selectedId, setSelectedId] = useState<string>(
    () => state.attachements[state.attachements.length - 1]?.id || ''
  );

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'attachements') return;
    if (navigationTarget.type === 'attachement') {
      setStatusFilter('all');
      setSelectedId(navigationTarget.id);
      clearNavigationTarget();
    } else if (navigationTarget.attachementStatus) {
      const targetSt = navigationTarget.attachementStatus;
      setStatusFilter(targetSt);
      const firstMatch =
        targetSt === 'all'
          ? state.attachements[state.attachements.length - 1]
          : state.attachements.find((a) => a.status === targetSt);
      if (firstMatch) setSelectedId(firstMatch.id);
      clearNavigationTarget();
    }
  }, [navigationTarget, state.attachements, clearNavigationTarget]);

  // Create/Edit Attachement Modal
  const [editingAtt, setEditingAtt] = useState<Attachement | null>(null);
  const [showAttModal, setShowAttModal] = useState(false);
  const [attForm, setAttForm] = useState({
    number: `ATT-0${state.attachements.length + 1}`,
    date: getTodayISO(),
    periodStart: getTodayISO(),
    periodEnd: getTodayISO(),
    status: 'brouillon' as AttachementStatus,
    notes: '',
  });

  // Add Line Form
  const [lineForm, setLineForm] = useState({
    articleId: state.articles[0]?.id || '',
    qtyPeriod: 0,
    location: '',
    notes: '',
  });

  // Edit Line Modal
  const [editingLine, setEditingLine] = useState<AttachementLine | null>(null);

  const visibleAttachements = useMemo(
    () =>
      statusFilter === 'all'
        ? state.attachements
        : state.attachements.filter((a) => a.status === statusFilter),
    [state.attachements, statusFilter]
  );

  const selectedAtt = useMemo(
    () =>
      visibleAttachements.find((a) => a.id === selectedId) ||
      visibleAttachements[0] ||
      undefined,
    [visibleAttachements, selectedId]
  );

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const decompte = useMemo(() => {
    if (!selectedAtt) return null;
    return computeDecompteForAttachement(
      state.attachements,
      selectedAtt.id,
      state.articles,
      state.settings
    );
  }, [selectedAtt, state.attachements, state.articles, state.settings]);

  const openCreateAtt = () => {
    setEditingAtt(null);
    setAttForm({
      number: `ATT-0${state.attachements.length + 1}`,
      date: getTodayISO(),
      periodStart: getTodayISO(),
      periodEnd: getTodayISO(),
      status: 'brouillon',
      notes: '',
    });
    setShowAttModal(true);
  };

  const openEditAtt = (att: Attachement) => {
    setEditingAtt(att);
    setAttForm({
      number: att.number,
      date: att.date,
      periodStart: att.periodStart,
      periodEnd: att.periodEnd,
      status: att.status,
      notes: att.notes || '',
    });
    setShowAttModal(true);
  };

  const handleSaveAtt = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAtt) {
      updateAttachement(editingAtt.id, {
        number: attForm.number.trim(),
        date: attForm.date,
        periodStart: attForm.periodStart,
        periodEnd: attForm.periodEnd,
        status: attForm.status,
        notes: attForm.notes,
      });
    } else {
      const created: Attachement = {
        id: `att-${Date.now()}`,
        number: attForm.number.trim() || `ATT-${state.attachements.length + 1}`,
        date: attForm.date,
        periodStart: attForm.periodStart,
        periodEnd: attForm.periodEnd,
        status: attForm.status,
        lines: [],
        notes: attForm.notes,
      };
      addAttachement(created);
      setSelectedId(created.id);
    }
    setShowAttModal(false);
    addToast(t.app.saved);
  };

  const handleAddLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAtt || !lineForm.articleId || lineForm.qtyPeriod <= 0) return;
    const newLine: AttachementLine = {
      id: `line-${Date.now()}`,
      articleId: lineForm.articleId,
      qtyPeriod: Number(lineForm.qtyPeriod),
      location: lineForm.location.trim(),
      notes: lineForm.notes.trim(),
    };
    updateAttachement(selectedAtt.id, {
      lines: [...selectedAtt.lines, newLine],
    });
    setLineForm({ ...lineForm, qtyPeriod: 0, location: '', notes: '' });
    addToast(t.app.saved);
  };

  const handleSaveEditedLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAtt || !editingLine) return;
    updateAttachement(selectedAtt.id, {
      lines: selectedAtt.lines.map((l) => (l.id === editingLine.id ? editingLine : l)),
    });
    setEditingLine(null);
    addToast(t.app.saved);
  };

  const handleRemoveLine = (lineId: string) => {
    if (!selectedAtt) return;
    updateAttachement(selectedAtt.id, {
      lines: selectedAtt.lines.filter((l) => l.id !== lineId),
    });
    addToast(t.app.deleted, 'info');
  };

  const advanceStatus = (att: Attachement) => {
    const next: AttachementStatus =
      att.status === 'brouillon'
        ? 'soumis'
        : att.status === 'soumis'
        ? 'valide'
        : 'brouillon';
    updateAttachement(att.id, { status: next });
    addToast(t.app.saved);
  };

  return (
    <div className="space-y-4 animate-page-in">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            {(['all', 'valide', 'soumis', 'brouillon'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {st === 'all' ? t.app.all : (t.statuses as Record<string, string>)[st]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {visibleAttachements.map((att) => (
              <button
                key={att.id}
                onClick={() => setSelectedId(att.id)}
                title={att.isAutoJournalSync ? t.attachements.autoJournalBadge : undefined}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-2 ${
                  selectedAtt?.id === att.id
                    ? 'bg-[#0f2942] text-white border-[#0f2942] dark:bg-orange-600 dark:border-orange-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{att.number}</span>
                {att.isAutoJournalSync && (
                  <span className="h-2 w-2 rounded-full bg-orange-400 shrink-0" />
                )}
                <span className="opacity-85 font-mono-num">{formatDateDMY(att.date)}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={openCreateAtt}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.attachements.newAttachement}</span>
        </button>
      </div>

      {!selectedAtt ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-xs text-slate-500">
          {t.attachements.selectAtt}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left 8 cols: Attachement Details & Lines */}
          <div className="xl:col-span-8 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {selectedAtt.number}
                    </h2>
                    <StatusBadge status={selectedAtt.status} size="md" />
                    {selectedAtt.isAutoJournalSync && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                        {t.attachements.autoJournalBadge}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
                    {t.attachements.period}: {formatDateDMY(selectedAtt.periodStart)} →{' '}
                    {formatDateDMY(selectedAtt.periodEnd)} · {t.app.date}:{' '}
                    {formatDateDMY(selectedAtt.date)}
                  </div>
                  {selectedAtt.isAutoJournalSync && (
                    <div className="mt-2 px-3 py-2 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 text-xs text-sky-900 dark:text-sky-200">
                      {t.attachements.autoJournalHint}
                    </div>
                  )}
                  {selectedAtt.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                      {selectedAtt.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    onClick={() => openEditAtt(selectedAtt)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5 text-sky-600" />
                    <span>{t.app.edit}</span>
                  </button>
                  <button
                    onClick={() => advanceStatus(selectedAtt)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                  >
                    <span>{t.attachements.advanceStatus}</span>
                    <ArrowRight className={`h-3.5 w-3.5 ${isRTL ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    onClick={() =>
                      exportAttachementToExcel(
                        selectedAtt,
                        state.attachements,
                        state.articles,
                        state.settings,
                        lang
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.app.exportExcel}</span>
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{t.app.printPdf}</span>
                  </button>
                  <ConfirmDeleteButton
                    onConfirm={() => {
                      deleteAttachement(selectedAtt.id);
                      setSelectedId('');
                      addToast(t.app.deleted, 'info');
                    }}
                  />
                </div>
              </div>

              {/* Lines Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <th className="py-2 px-2 text-start">{t.bordereau.prixNo}</th>
                      <th className="py-2 px-2 text-start">{t.bordereau.designation}</th>
                      <th className="py-2 px-2 text-center">{t.bordereau.unit}</th>
                      <th className="py-2 px-2 text-end">{t.attachements.qtyPeriod}</th>
                      <th className="py-2 px-2 text-end">{t.bordereau.puHT}</th>
                      <th className="py-2 px-2 text-end">{t.bordereau.amountMarket}</th>
                      <th className="py-2 px-2 text-start">{t.app.location}</th>
                      <th className="py-2 px-2 text-end no-print">{t.app.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedAtt.lines.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-600 dark:text-slate-300">
                          {t.attachements.noLines}
                        </td>
                      </tr>
                    ) : (
                      selectedAtt.lines.map((line) => {
                        const art = articleMap.get(line.articleId);
                        if (!art) return null;
                        const amt = line.qtyPeriod * art.puHT;
                        return (
                          <tr
                            key={line.id}
                            className="border-b border-slate-100 dark:border-slate-800/70"
                          >
                            <td className="py-2.5 px-2 font-mono-num font-bold text-slate-900 dark:text-slate-100">
                              {art.prixNo}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {lang === 'ar' ? art.designationAr : art.designationFr}
                              </div>
                              {line.notes && (
                                <div className="text-xs text-slate-600 dark:text-slate-300">{line.notes}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center">{art.unit}</td>
                            <td className="py-2.5 px-2 text-end font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                              {formatMoroccanNumber(line.qtyPeriod, 2)}
                            </td>
                            <td className="py-2.5 px-2 text-end font-mono-num text-slate-800 dark:text-slate-200">
                              {formatMoroccanNumber(art.puHT, 2)}
                            </td>
                            <td className="py-2.5 px-2 text-end font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                              {formatMoroccanNumber(amt, 2)}
                            </td>
                            <td className="py-2.5 px-2 text-slate-700 dark:text-slate-200">
                              {line.location || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-end no-print whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingLine({ ...line })}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  title={t.app.edit}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <ConfirmDeleteButton onConfirm={() => handleRemoveLine(line.id)} />
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Inline Add Line Form */}
              <form
                onSubmit={handleAddLine}
                className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end no-print"
              >
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t.bordereau.designation}
                  </label>
                  <select
                    value={lineForm.articleId}
                    onChange={(e) => setLineForm({ ...lineForm, articleId: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {state.articles.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.prixNo} — {(lang === 'ar' ? a.designationAr : a.designationFr).slice(0, 52)} ({a.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t.attachements.qtyPeriod}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={lineForm.qtyPeriod || ''}
                    onChange={(e) =>
                      setLineForm({ ...lineForm, qtyPeriod: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t.app.location}
                  </label>
                  <input
                    value={lineForm.location}
                    onChange={(e) => setLineForm({ ...lineForm, location: e.target.value })}
                    placeholder="Voie / PK..."
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-xl bg-[#0f2942] text-white text-xs font-semibold hover:bg-[#173a5c]"
                  >
                    + {t.app.add}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Right 4 cols: Décompte Provisoire */}
          <div className="xl:col-span-4 space-y-4">
            {decompte && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t.attachements.decompteTitle}
                  </h3>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                    {decompte.number}
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.attachements.cumulTravauxHT}
                    </span>
                    <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                      {formatCurrencyDH(decompte.cumulTravauxHT)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.attachements.previousTravauxHT}
                    </span>
                    <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                      - {formatCurrencyDH(decompte.previousTravauxHT)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-bold text-slate-900 dark:text-slate-100">
                    <span>{t.attachements.periodTravauxHT}</span>
                    <span className="font-mono-num">
                      {formatCurrencyDH(decompte.periodTravauxHT)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-amber-700 dark:text-amber-400">
                    <span>
                      {t.attachements.retenueGarantie} (
                      {Math.round(state.settings.retenueGarantieRate * 100)}%, max{' '}
                      {Math.round(state.settings.retenueGarantieCapRate * 100)}%)
                    </span>
                    <span className="font-mono-num">
                      - {formatCurrencyDH(decompte.retenueGarantiePeriod)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      {t.attachements.tvaLabel} ({Math.round(state.settings.tvaRate * 100)}%)
                    </span>
                    <span className="font-mono-num">+ {formatCurrencyDH(decompte.tvaAmount)}</span>
                  </div>

                  <div className="mt-3 p-3.5 rounded-xl bg-[#0f2942] text-white flex items-center justify-between gap-2">
                    <span className="font-bold">{t.attachements.netAPayer}</span>
                    <span className="font-mono-num text-base font-bold text-emerald-300">
                      {formatCurrencyDH(decompte.netAPayerTTC)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Attachement Modal */}
      {showAttModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingAtt ? `${t.app.edit} — ${editingAtt.number}` : t.attachements.newAttachement}
              </h3>
              <button onClick={() => setShowAttModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveAtt} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.attachements.attNumber}</label>
                  <input
                    required
                    value={attForm.number}
                    onChange={(e) => setAttForm({ ...attForm, number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.app.date}</label>
                  <input
                    type="date"
                    required
                    value={attForm.date}
                    onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Début période</label>
                  <input
                    type="date"
                    required
                    value={attForm.periodStart}
                    onChange={(e) => setAttForm({ ...attForm, periodStart: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Fin période</label>
                  <input
                    type="date"
                    required
                    value={attForm.periodEnd}
                    onChange={(e) => setAttForm({ ...attForm, periodEnd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.status}</label>
                <select
                  value={attForm.status}
                  onChange={(e) =>
                    setAttForm({ ...attForm, status: e.target.value as AttachementStatus })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="brouillon">{t.statuses.brouillon}</option>
                  <option value="soumis">{t.statuses.soumis}</option>
                  <option value="valide">{t.statuses.valide}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.notes}</label>
                <textarea
                  rows={2}
                  value={attForm.notes}
                  onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAttModal(false)}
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

      {/* Edit Attachement Line Modal */}
      {editingLine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{t.app.edit}</h3>
              <button onClick={() => setEditingLine(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveEditedLine} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation}</label>
                <select
                  value={editingLine.articleId}
                  onChange={(e) => setEditingLine({ ...editingLine, articleId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {state.articles.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.prixNo} — {(lang === 'ar' ? a.designationAr : a.designationFr).slice(0, 50)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.attachements.qtyPeriod}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={editingLine.qtyPeriod}
                  onChange={(e) =>
                    setEditingLine({ ...editingLine, qtyPeriod: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.location}</label>
                <input
                  value={editingLine.location}
                  onChange={(e) => setEditingLine({ ...editingLine, location: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.notes}</label>
                <textarea
                  rows={2}
                  value={editingLine.notes}
                  onChange={(e) => setEditingLine({ ...editingLine, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLine(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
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
