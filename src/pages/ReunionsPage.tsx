import React, { useState } from 'react';
import { CheckSquare, Pencil, Plus, Square, Users, X } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, getTodayISO } from '../lib/formatters';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { MeetingAction, SiteMeeting } from '../types/vrd';

export const ReunionsPage: React.FC = () => {
  const { state, addSiteMeeting, updateSiteMeeting, deleteSiteMeeting, addToast } = useProject();
  const { t } = useI18n();

  const [showModal, setShowModal] = useState(false);
  const [editingPV, setEditingPV] = useState<SiteMeeting | null>(null);
  const [form, setForm] = useState({
    number: `PV-0${state.meetings.length + 8}`,
    date: getTodayISO(),
    title: '',
    attendeesText: 'MO MARCHICA MED, BET Elite Études, Entreprise TAFILALET TRAVAUX',
    agendaText: '',
    decisionsText: '',
  });

  const [editingAction, setEditingAction] = useState<{
    pvId: string;
    action: MeetingAction;
  } | null>(null);

  const [newActionByPv, setNewActionByPv] = useState<
    Record<string, { description: string; responsible: string; dueDate: string }>
  >({});

  const openCreatePV = () => {
    setEditingPV(null);
    setForm({
      number: `PV-0${state.meetings.length + 8}`,
      date: getTodayISO(),
      title: '',
      attendeesText: 'MO MARCHICA MED, BET Elite Études, Entreprise TAFILALET TRAVAUX',
      agendaText: '',
      decisionsText: '',
    });
    setShowModal(true);
  };

  const openEditPV = (pv: SiteMeeting) => {
    setEditingPV(pv);
    setForm({
      number: pv.number,
      date: pv.date,
      title: pv.title,
      attendeesText: pv.attendees.join(', '),
      agendaText: pv.agendaPoints.join('\n'),
      decisionsText: pv.decisions.join('\n'),
    });
    setShowModal(true);
  };

  const handleToggleAction = (pv: SiteMeeting, actionId: string) => {
    updateSiteMeeting(pv.id, {
      actions: pv.actions.map((a) => (a.id === actionId ? { ...a, done: !a.done } : a)),
    });
  };

  const handleDeleteAction = (pv: SiteMeeting, actionId: string) => {
    updateSiteMeeting(pv.id, {
      actions: pv.actions.filter((a) => a.id !== actionId),
    });
    addToast(t.app.deleted, 'info');
  };

  const handleAddAction = (pv: SiteMeeting) => {
    const draft = newActionByPv[pv.id];
    if (!draft || !draft.description.trim()) return;
    updateSiteMeeting(pv.id, {
      actions: [
        ...pv.actions,
        {
          id: `act-${Date.now()}`,
          description: draft.description.trim(),
          responsible: draft.responsible || 'Entreprise',
          dueDate: draft.dueDate || getTodayISO(),
          done: false,
        },
      ],
    });
    setNewActionByPv((p) => ({
      ...p,
      [pv.id]: { description: '', responsible: 'TAFILALET TRAVAUX', dueDate: getTodayISO() },
    }));
    addToast(t.app.saved);
  };

  const handleSavePV = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      number: form.number.trim(),
      date: form.date,
      title: form.title.trim(),
      attendees: form.attendeesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      agendaPoints: form.agendaText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      decisions: form.decisionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    if (editingPV) {
      updateSiteMeeting(editingPV.id, payload);
    } else {
      addSiteMeeting({
        id: `pv-${Date.now()}`,
        ...payload,
        actions: [],
      });
    }
    setShowModal(false);
    addToast(t.app.saved);
  };

  return (
    <div className="space-y-4 animate-page-in">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Users className="h-4.5 w-4.5 text-sky-600" />
          <span>{t.reunions.title}</span>
        </div>
        <button
          onClick={openCreatePV}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.reunions.newPV}</span>
        </button>
      </div>

      <div className="space-y-4">
        {state.meetings.map((pv) => {
          const draft = newActionByPv[pv.id] || {
            description: '',
            responsible: 'TAFILALET TRAVAUX',
            dueDate: getTodayISO(),
          };
          return (
            <div
              key={pv.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="font-mono-num font-bold text-orange-600 dark:text-orange-400">
                    {pv.number}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {pv.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-slate-700 dark:text-slate-300 font-semibold">{formatDateDMY(pv.date)}</span>
                  <button
                    type="button"
                    onClick={() => openEditPV(pv)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                    title={t.app.edit}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <ConfirmDeleteButton
                    onConfirm={() => {
                      deleteSiteMeeting(pv.id);
                      addToast(t.app.deleted, 'info');
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t.reunions.attendees}
                </div>
                <p className="text-slate-600 dark:text-slate-400">{pv.attendees.join(' · ')}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1.5">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {t.reunions.agenda}
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                    {pv.agendaPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1.5">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {t.reunions.decisions}
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                    {pv.decisions.map((dc, i) => (
                      <li key={i}>{dc}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Tracker */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  {t.reunions.actionsTracker}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pv.actions.map((act) => (
                    <div
                      key={act.id}
                      className="py-2 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleAction(pv, act.id)}
                        className="flex items-center gap-2.5 text-start flex-1 min-w-0"
                      >
                        {act.done ? (
                          <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={`truncate ${
                            act.done
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 dark:text-slate-200 font-medium'
                          }`}
                        >
                          {act.description}
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-700 dark:text-slate-300 font-mono-num">
                          {act.responsible} · {formatDateDMY(act.dueDate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingAction({ pvId: pv.id, action: { ...act } })}
                          className="p-1 rounded text-slate-400 hover:text-sky-600"
                          title={t.app.edit}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <ConfirmDeleteButton onConfirm={() => handleDeleteAction(pv, act.id)} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
                  <input
                    value={draft.description}
                    onChange={(e) =>
                      setNewActionByPv((p) => ({
                        ...p,
                        [pv.id]: { ...draft, description: e.target.value },
                      }))
                    }
                    placeholder={t.reunions.addAction}
                    className="sm:col-span-5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    value={draft.responsible}
                    onChange={(e) =>
                      setNewActionByPv((p) => ({
                        ...p,
                        [pv.id]: { ...draft, responsible: e.target.value },
                      }))
                    }
                    placeholder={t.nc.responsible}
                    className="sm:col-span-3 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    type="date"
                    value={draft.dueDate}
                    onChange={(e) =>
                      setNewActionByPv((p) => ({
                        ...p,
                        [pv.id]: { ...draft, dueDate: e.target.value },
                      }))
                    }
                    className="sm:col-span-2 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                  <button
                    onClick={() => handleAddAction(pv)}
                    className="sm:col-span-2 py-1.5 px-3 rounded-xl bg-[#0f2942] text-white font-semibold hover:bg-[#173a5c]"
                  >
                    + {t.app.add}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit PV Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingPV ? `${t.app.edit} — ${editingPV.number}` : t.reunions.newPV}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSavePV} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">N° PV</label>
                  <input
                    required
                    value={form.number}
                    onChange={(e) => setForm({ ...form, number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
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
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation}</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.reunions.attendees}</label>
                <input
                  value={form.attendeesText}
                  onChange={(e) => setForm({ ...form, attendeesText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.reunions.agenda}</label>
                <textarea
                  rows={2}
                  value={form.agendaText}
                  onChange={(e) => setForm({ ...form, agendaText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.reunions.decisions}</label>
                <textarea
                  rows={2}
                  value={form.decisionsText}
                  onChange={(e) => setForm({ ...form, decisionsText: e.target.value })}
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

      {/* Edit Action Modal */}
      {editingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{t.app.edit}</h3>
              <button onClick={() => setEditingAction(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const pv = state.meetings.find((m) => m.id === editingAction.pvId);
                if (!pv) return;
                updateSiteMeeting(pv.id, {
                  actions: pv.actions.map((a) =>
                    a.id === editingAction.action.id ? editingAction.action : a
                  ),
                });
                setEditingAction(null);
                addToast(t.app.saved);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation}</label>
                <input
                  required
                  value={editingAction.action.description}
                  onChange={(e) =>
                    setEditingAction({
                      ...editingAction,
                      action: { ...editingAction.action, description: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.nc.responsible}</label>
                  <input
                    value={editingAction.action.responsible}
                    onChange={(e) =>
                      setEditingAction({
                        ...editingAction,
                        action: { ...editingAction.action, responsible: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.nc.dueDate}</label>
                  <input
                    type="date"
                    value={editingAction.action.dueDate}
                    onChange={(e) =>
                      setEditingAction({
                        ...editingAction,
                        action: { ...editingAction.action, dueDate: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAction(null)}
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
