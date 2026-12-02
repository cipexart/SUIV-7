import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Kanban,
  Pencil,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, getTodayISO } from '../lib/formatters';
import { compressImageFile } from '../lib/exporters';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { NCSeverity, NCStatus, NonConformity } from '../types/vrd';

export const NonConformitesPage: React.FC = () => {
  const {
    state,
    globalSearch,
    navigationTarget,
    clearNavigationTarget,
    addNonConformity,
    updateNonConformity,
    deleteNonConformity,
    addToast,
  } = useProject();
  const { lang, t } = useI18n();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | NCStatus>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingNC, setEditingNC] = useState<NonConformity | null>(null);

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'nc') return;
    if (navigationTarget.ncFilter) {
      setStatusFilter(navigationTarget.ncFilter);
      if (navigationTarget.ncFilter === 'open') {
        setViewMode('table');
      }
    }
    clearNavigationTarget();
  }, [navigationTarget, clearNavigationTarget]);

  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    articleId: state.articles[0]?.id || '',
    location: '',
    severity: 'majeure' as NCSeverity,
    status: 'ouverte' as NCStatus,
    responsible: 'TAFILALET TRAVAUX',
    dueDate: getTodayISO(),
    photoDataUrl: '',
  });

  const articleMap = useMemo(
    () => new Map(state.articles.map((a) => [a.id, a])),
    [state.articles]
  );

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.nonConformities.filter((n) => {
      if (statusFilter === 'open' && n.status === 'levee') return false;
      if (statusFilter !== 'all' && statusFilter !== 'open' && n.status !== statusFilter) {
        return false;
      }
      if (q) {
        const match = `${n.code} ${n.title} ${n.location} ${n.responsible}`.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [state.nonConformities, globalSearch, statusFilter]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 700, 0.7);
    setForm((p) => ({ ...p, photoDataUrl: dataUrl }));
  };

  const openCreateModal = () => {
    setEditingNC(null);
    setForm({
      code: `NC-0${state.nonConformities.length + 1}`,
      title: '',
      description: '',
      articleId: state.articles[0]?.id || '',
      location: '',
      severity: 'majeure',
      status: 'ouverte',
      responsible: 'TAFILALET TRAVAUX',
      dueDate: getTodayISO(),
      photoDataUrl: '',
    });
    setShowModal(true);
  };

  const openEditModal = (item: NonConformity) => {
    setEditingNC(item);
    setForm({
      code: item.code,
      title: item.title,
      description: item.description,
      articleId: item.articleId || '',
      location: item.location,
      severity: item.severity,
      status: item.status,
      responsible: item.responsible,
      dueDate: item.dueDate,
      photoDataUrl: item.photoDataUrl || '',
    });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (editingNC) {
      updateNonConformity(editingNC.id, {
        code: form.code.trim() || editingNC.code,
        title: form.title.trim(),
        description: form.description.trim(),
        articleId: form.articleId || undefined,
        location: form.location.trim(),
        severity: form.severity,
        status: form.status,
        responsible: form.responsible.trim(),
        dueDate: form.dueDate,
        closedDate: form.status === 'levee' ? editingNC.closedDate || getTodayISO() : undefined,
        photoDataUrl: form.photoDataUrl || undefined,
      });
    } else {
      const created: NonConformity = {
        id: `nc-${Date.now()}`,
        code: form.code.trim() || `NC-0${state.nonConformities.length + 1}`,
        title: form.title.trim(),
        description: form.description.trim(),
        articleId: form.articleId || undefined,
        location: form.location.trim(),
        severity: form.severity,
        status: form.status,
        responsible: form.responsible.trim(),
        openedDate: getTodayISO(),
        dueDate: form.dueDate,
        photoDataUrl: form.photoDataUrl || undefined,
      };
      addNonConformity(created);
    }
    setShowModal(false);
    addToast(t.app.saved);
  };

  const columns: { status: NCStatus; label: string }[] = [
    { status: 'ouverte', label: t.statuses.ouverte },
    { status: 'en_cours', label: t.statuses.en_cours },
    { status: 'levee', label: t.statuses.levee },
  ];

  return (
    <div className="space-y-4 animate-page-in">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>{t.nc.kanbanView}</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{t.nc.tableView}</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 font-semibold rounded-lg transition-colors ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.app.all}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('open')}
              className={`px-3 py-1.5 font-semibold rounded-lg transition-colors ${
                statusFilter === 'open'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.nc.openOnly}
            </button>
          </div>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-red-600 text-white hover:bg-red-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.nc.newNC}</span>
        </button>
      </div>

      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {columns
            .filter((col) => !(statusFilter === 'open' && col.status === 'levee'))
            .map((col) => {
              const items = filtered.filter((n) => n.status === col.status);
              return (
                <div
                  key={col.status}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {col.label}
                    </span>
                    <span className="text-xs font-mono-num font-bold text-slate-800 dark:text-slate-200">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => {
                      const art = item.articleId ? articleMap.get(item.articleId) : undefined;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5 text-xs shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
                              {item.code}
                            </span>
                            <StatusBadge status={item.severity} />
                          </div>

                          <div className="font-bold text-slate-900 dark:text-slate-100 leading-snug">
                            {item.title}
                          </div>

                          {item.description && (
                            <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                              {item.description}
                            </p>
                          )}

                          {item.photoDataUrl && (
                            <img
                              src={item.photoDataUrl}
                              alt={item.code}
                              className="h-28 w-full object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                            />
                          )}

                          <div className="text-xs text-slate-700 dark:text-slate-300 space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <div>{item.location}</div>
                            {art && (
                              <div className="text-sky-700 dark:text-sky-400 font-medium truncate">
                                {art.prixNo} · {lang === 'ar' ? art.designationAr : art.designationFr}
                              </div>
                            )}
                            <div className="flex justify-between font-mono-num pt-1 text-slate-800 dark:text-slate-200">
                              <span>{item.responsible}</span>
                              <span className="font-semibold">{formatDateDMY(item.dueDate)}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-1">
                            <select
                              value={item.status}
                              onChange={(e) =>
                                updateNonConformity(item.id, {
                                  status: e.target.value as NCStatus,
                                  closedDate:
                                    e.target.value === 'levee' ? getTodayISO() : undefined,
                                })
                              }
                              className="flex-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                            >
                              <option value="ouverte">{t.statuses.ouverte}</option>
                              <option value="en_cours">{t.statuses.en_cours}</option>
                              <option value="levee">{t.statuses.levee}</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                              title={t.app.edit}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <ConfirmDeleteButton
                              onConfirm={() => {
                                deleteNonConformity(item.id);
                                addToast(t.app.deleted, 'info');
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <th className="p-3 text-start">Code</th>
                  <th className="p-3 text-start">{t.bordereau.designation}</th>
                  <th className="p-3 text-start">{t.app.location}</th>
                  <th className="p-3 text-start">{t.nc.severity}</th>
                  <th className="p-3 text-start">{t.nc.responsible}</th>
                  <th className="p-3 text-start">{t.nc.dueDate}</th>
                  <th className="p-3 text-start">{t.app.status}</th>
                  <th className="p-3 text-end">{t.app.actions}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((n) => (
                  <tr key={n.id} className="border-b border-slate-100 dark:border-slate-800/70">
                    <td className="p-3 font-mono-num font-bold">{n.code}</td>
                    <td className="p-3 font-semibold">{n.title}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{n.location}</td>
                    <td className="p-3">
                      <StatusBadge status={n.severity} />
                    </td>
                    <td className="p-3">{n.responsible}</td>
                    <td className="p-3 font-mono-num">{formatDateDMY(n.dueDate)}</td>
                    <td className="p-3">
                      <StatusBadge status={n.status} />
                    </td>
                    <td className="p-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(n)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                          title={t.app.edit}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <ConfirmDeleteButton
                          onConfirm={() => {
                            deleteNonConformity(n.id);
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
      )}

      {/* Modal Create / Edit NC */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingNC ? `${t.app.edit} — ${editingNC.code}` : t.nc.newNC}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Code</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">{t.bordereau.designation}</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.nc.description}</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.journal.linkedArticles}</label>
                <select
                  value={form.articleId}
                  onChange={(e) => setForm({ ...form, articleId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">—</option>
                  {state.articles.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.prixNo} — {(lang === 'ar' ? a.designationAr : a.designationFr).slice(0, 52)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.nc.severity}</label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value as NCSeverity })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="mineure">{t.statuses.mineure}</option>
                    <option value="majeure">{t.statuses.majeure}</option>
                    <option value="critique">{t.statuses.critique}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.app.status}</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as NCStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="ouverte">{t.statuses.ouverte}</option>
                    <option value="en_cours">{t.statuses.en_cours}</option>
                    <option value="levee">{t.statuses.levee}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.nc.dueDate}</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.app.location}</label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.nc.responsible}</label>
                  <input
                    value={form.responsible}
                    onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{t.journal.addPhoto}</span>
                  <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                </label>
                {form.photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, photoDataUrl: '' })}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    {t.app.delete} photo
                  </button>
                )}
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
                  className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold"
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
