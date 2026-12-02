import React, { useMemo, useState } from 'react';
import { FileCheck2, Pencil, Plus, X } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, formatPercent, getTodayISO } from '../lib/formatters';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { RecolementDoc, RecolementStatus } from '../types/vrd';

export const RecolementPage: React.FC = () => {
  const { state, updateRecolementDoc, addRecolementDoc, deleteRecolementDoc, addToast } =
    useProject();
  const { lang, t } = useI18n();
  const [showModal, setShowModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState<RecolementDoc | null>(null);

  const [form, setForm] = useState({
    categoryFr: 'Plans de Récolement',
    categoryAr: 'مخططات التنفيذ النهائية',
    titleFr: '',
    titleAr: '',
    reference: '',
    status: 'manquant' as RecolementStatus,
    notes: '',
  });

  const completionPct = useMemo(() => {
    if (state.recolement.length === 0) return 0;
    const score = state.recolement.reduce((sum, d) => {
      if (d.status === 'valide') return sum + 1;
      if (d.status === 'depose') return sum + 0.75;
      if (d.status === 'en_preparation') return sum + 0.35;
      return sum;
    }, 0);
    return (score / state.recolement.length) * 100;
  }, [state.recolement]);

  const openCreateModal = () => {
    setEditingDoc(null);
    setForm({
      categoryFr: 'Plans de Récolement',
      categoryAr: 'مخططات التنفيذ النهائية',
      titleFr: '',
      titleAr: '',
      reference: `DOC-${state.recolement.length + 1}`,
      status: 'manquant',
      notes: '',
    });
    setShowModal(true);
  };

  const openEditModal = (doc: RecolementDoc) => {
    setEditingDoc(doc);
    setForm({
      categoryFr: doc.categoryFr,
      categoryAr: doc.categoryAr,
      titleFr: doc.titleFr,
      titleAr: doc.titleAr,
      reference: doc.reference,
      status: doc.status,
      notes: doc.notes,
    });
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titleFr.trim()) return;
    if (editingDoc) {
      updateRecolementDoc(editingDoc.id, {
        categoryFr: form.categoryFr,
        categoryAr: form.categoryAr,
        titleFr: form.titleFr.trim(),
        titleAr: form.titleAr.trim() || form.titleFr.trim(),
        reference: form.reference.trim(),
        status: form.status,
        updatedDate: getTodayISO(),
        notes: form.notes.trim(),
      });
    } else {
      addRecolementDoc({
        id: `rec-${Date.now()}`,
        categoryFr: form.categoryFr,
        categoryAr: form.categoryAr,
        titleFr: form.titleFr.trim(),
        titleAr: form.titleAr.trim() || form.titleFr.trim(),
        status: form.status,
        reference: form.reference.trim() || `DOC-${state.recolement.length + 1}`,
        updatedDate: getTodayISO(),
        notes: form.notes.trim(),
      });
    }
    setShowModal(false);
    addToast(t.app.saved);
  };

  return (
    <div className="space-y-4 animate-page-in">
      {/* Completion Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 flex-1 max-w-xl">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-emerald-600" />
              {t.recolement.completion}
            </span>
            <span className="font-mono-num font-bold text-emerald-600">
              {formatPercent(completionPct, 1)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-500"
              style={{ width: `${Math.min(100, completionPct)}%` }}
            />
          </div>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.recolement.newDoc}</span>
        </button>
      </div>

      {/* Checklist Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                <th className="p-3 text-start">{t.recolement.reference}</th>
                <th className="p-3 text-start">{t.recolement.category}</th>
                <th className="p-3 text-start">{t.bordereau.designation}</th>
                <th className="p-3 text-start">{t.app.status}</th>
                <th className="p-3 text-start">{t.app.date}</th>
                <th className="p-3 text-start">{t.app.notes}</th>
                <th className="p-3 text-end">{t.app.actions}</th>
              </tr>
            </thead>
            <tbody>
              {state.recolement.map((doc) => (
                <tr key={doc.id} className="border-b border-slate-100 dark:border-slate-800/70">
                  <td className="p-3 font-mono-num font-bold text-slate-700 dark:text-slate-300">
                    {doc.reference}
                  </td>
                  <td className="p-3 text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? doc.categoryAr : doc.categoryFr}
                  </td>
                  <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'ar' ? doc.titleAr : doc.titleFr}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={doc.status} />
                      <select
                        value={doc.status}
                        onChange={(e) =>
                          updateRecolementDoc(doc.id, {
                            status: e.target.value as RecolementStatus,
                            updatedDate: getTodayISO(),
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="manquant">{t.statuses.manquant}</option>
                        <option value="en_preparation">{t.statuses.en_preparation}</option>
                        <option value="depose">{t.statuses.depose}</option>
                        <option value="valide">{t.statuses.valide}</option>
                      </select>
                    </div>
                  </td>
                  <td className="p-3 font-mono-num text-slate-800 dark:text-slate-200">
                    {formatDateDMY(doc.updatedDate)}
                  </td>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{doc.notes}</td>
                  <td className="p-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                        title={t.app.edit}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <ConfirmDeleteButton
                        onConfirm={() => {
                          deleteRecolementDoc(doc.id);
                          addToast(t.app.deleted, 'info');
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingDoc ? t.app.edit : t.recolement.newDoc}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.recolement.reference}</label>
                  <input
                    value={form.reference}
                    onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.app.status}</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as RecolementStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="manquant">{t.statuses.manquant}</option>
                    <option value="en_preparation">{t.statuses.en_preparation}</option>
                    <option value="depose">{t.statuses.depose}</option>
                    <option value="valide">{t.statuses.valide}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.recolement.category} (FR)</label>
                <input
                  value={form.categoryFr}
                  onChange={(e) => setForm({ ...form, categoryFr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation} (FR)</label>
                <input
                  required
                  value={form.titleFr}
                  onChange={(e) => setForm({ ...form, titleFr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation} (AR)</label>
                <input
                  dir="rtl"
                  value={form.titleAr}
                  onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.notes}</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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
