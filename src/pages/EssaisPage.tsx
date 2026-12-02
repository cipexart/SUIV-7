import React, { useState } from 'react';
import {
  FileText,
  FlaskConical,
  PackageCheck,
  Pencil,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY, getTodayISO } from '../lib/formatters';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import {
  LabTest,
  LabTestType,
  MaterialApproval,
  MaterialApprovalStatus,
  TestResultStatus,
} from '../types/vrd';

export const EssaisPage: React.FC = () => {
  const {
    state,
    addLabTest,
    updateLabTest,
    deleteLabTest,
    addMaterialApproval,
    updateMaterialApproval,
    deleteMaterialApproval,
    addToast,
  } = useProject();
  const { lang, t } = useI18n();

  const [tab, setTab] = useState<'tests' | 'materials'>('tests');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [showTestModal, setShowTestModal] = useState(false);
  const [editingTest, setEditingTest] = useState<LabTest | null>(null);
  const [testForm, setTestForm] = useState({
    type: 'compactage' as LabTestType,
    titleFr: '',
    titleAr: '',
    date: getTodayISO(),
    location: '',
    measuredValue: '',
    requiredStandard: '',
    status: 'planifie' as TestResultStatus,
    laboratory: 'LPEE Nador',
    attachmentName: '',
    attachmentDataUrl: '',
  });

  const [showMatModal, setShowMatModal] = useState(false);
  const [editingMat, setEditingMat] = useState<MaterialApproval | null>(null);
  const [matForm, setMatForm] = useState({
    materialNameFr: '',
    materialNameAr: '',
    supplier: '',
    lotId: state.lots[0]?.id || 'lot-1',
    submissionDate: getTodayISO(),
    approvalDate: '',
    status: 'en_attente' as MaterialApprovalStatus,
    referenceDoc: '',
    notes: '',
  });

  const handleTestFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setTestForm((p) => ({
        ...p,
        attachmentName: file.name,
        attachmentDataUrl: String(reader.result),
      }));
    };
    reader.readAsDataURL(file);
  };

  const openCreateTest = () => {
    setEditingTest(null);
    setTestForm({
      type: 'compactage',
      titleFr: '',
      titleAr: '',
      date: getTodayISO(),
      location: '',
      measuredValue: '',
      requiredStandard: '',
      status: 'planifie',
      laboratory: 'LPEE Nador',
      attachmentName: '',
      attachmentDataUrl: '',
    });
    setShowTestModal(true);
  };

  const openEditTest = (lt: LabTest) => {
    setEditingTest(lt);
    setTestForm({
      type: lt.type,
      titleFr: lt.titleFr,
      titleAr: lt.titleAr,
      date: lt.date,
      location: lt.location,
      measuredValue: lt.measuredValue,
      requiredStandard: lt.requiredStandard,
      status: lt.status,
      laboratory: lt.laboratory,
      attachmentName: lt.attachmentName || '',
      attachmentDataUrl: lt.attachmentDataUrl || '',
    });
    setShowTestModal(true);
  };

  const handleSaveTest = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      type: testForm.type,
      titleFr: testForm.titleFr || (t.essais.types as Record<string, string>)[testForm.type],
      titleAr:
        testForm.titleAr ||
        testForm.titleFr ||
        (t.essais.types as Record<string, string>)[testForm.type],
      date: testForm.date,
      location: testForm.location,
      measuredValue: testForm.measuredValue || 'En attente',
      requiredStandard: testForm.requiredStandard,
      status: testForm.status,
      laboratory: testForm.laboratory,
      attachmentName: testForm.attachmentName || undefined,
      attachmentDataUrl: testForm.attachmentDataUrl || undefined,
    };
    if (editingTest) {
      updateLabTest(editingTest.id, payload);
    } else {
      addLabTest({ id: `lt-${Date.now()}`, ...payload });
    }
    setShowTestModal(false);
    addToast(t.app.saved);
  };

  const openCreateMat = () => {
    setEditingMat(null);
    setMatForm({
      materialNameFr: '',
      materialNameAr: '',
      supplier: '',
      lotId: state.lots[0]?.id || 'lot-1',
      submissionDate: getTodayISO(),
      approvalDate: '',
      status: 'en_attente',
      referenceDoc: '',
      notes: '',
    });
    setShowMatModal(true);
  };

  const openEditMat = (m: MaterialApproval) => {
    setEditingMat(m);
    setMatForm({
      materialNameFr: m.materialNameFr,
      materialNameAr: m.materialNameAr,
      supplier: m.supplier,
      lotId: m.lotId,
      submissionDate: m.submissionDate,
      approvalDate: m.approvalDate || '',
      status: m.status,
      referenceDoc: m.referenceDoc,
      notes: m.notes,
    });
    setShowMatModal(true);
  };

  const handleSaveMat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.materialNameFr.trim()) return;
    const payload = {
      materialNameFr: matForm.materialNameFr.trim(),
      materialNameAr: matForm.materialNameAr.trim() || matForm.materialNameFr.trim(),
      supplier: matForm.supplier.trim(),
      lotId: matForm.lotId,
      submissionDate: matForm.submissionDate,
      approvalDate: matForm.approvalDate || undefined,
      status: matForm.status,
      referenceDoc: matForm.referenceDoc.trim(),
      notes: matForm.notes.trim(),
    };
    if (editingMat) {
      updateMaterialApproval(editingMat.id, payload);
    } else {
      addMaterialApproval({ id: `mat-${Date.now()}`, ...payload });
    }
    setShowMatModal(false);
    addToast(t.app.saved);
  };

  const filteredTests = state.labTests.filter(
    (lt) => typeFilter === 'all' || lt.type === typeFilter
  );

  return (
    <div className="space-y-4 animate-page-in">
      {/* Sub-Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            onClick={() => setTab('tests')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg ${
              tab === 'tests'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>{t.essais.tabTests}</span>
          </button>
          <button
            onClick={() => setTab('materials')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg ${
              tab === 'materials'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span>{t.essais.tabMaterials}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'tests' && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">{t.app.all}</option>
              {Object.entries(t.essais.types).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => (tab === 'tests' ? openCreateTest() : openCreateMat())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-orange-600 text-white hover:bg-orange-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{tab === 'tests' ? t.essais.newTest : t.essais.newMaterial}</span>
          </button>
        </div>
      </div>

      {tab === 'tests' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <th className="p-3 text-start">{t.app.date}</th>
                  <th className="p-3 text-start">{t.essais.testType}</th>
                  <th className="p-3 text-start">{t.app.location}</th>
                  <th className="p-3 text-start">{t.essais.measuredValue}</th>
                  <th className="p-3 text-start">{t.essais.requiredStandard}</th>
                  <th className="p-3 text-start">{t.essais.laboratory}</th>
                  <th className="p-3 text-start">{t.app.status}</th>
                  <th className="p-3 text-end">{t.app.actions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTests.map((lt) => (
                  <tr
                    key={lt.id}
                    className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="p-3 font-mono-num whitespace-nowrap">{formatDateDMY(lt.date)}</td>
                    <td className="p-3 min-w-[220px]">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {lang === 'ar' ? lt.titleAr : lt.titleFr}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {(t.essais.types as Record<string, string>)[lt.type]}
                      </div>
                      {lt.attachmentName && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400">
                          <FileText className="h-3.5 w-3.5" />
                          <span>{lt.attachmentName}</span>
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{lt.location}</td>
                    <td className="p-3 font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {lt.measuredValue}
                    </td>
                    <td className="p-3 text-slate-500 dark:text-slate-400">{lt.requiredStandard}</td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{lt.laboratory}</td>
                    <td className="p-3">
                      <select
                        value={lt.status}
                        onChange={(e) =>
                          updateLabTest(lt.id, { status: e.target.value as TestResultStatus })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                      >
                        <option value="planifie">{t.statuses.planifie}</option>
                        <option value="conforme">{t.statuses.conforme}</option>
                        <option value="non_conforme">{t.statuses.non_conforme}</option>
                      </select>
                    </td>
                    <td className="p-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditTest(lt)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                          title={t.app.edit}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <ConfirmDeleteButton
                          onConfirm={() => {
                            deleteLabTest(lt.id);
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
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <th className="p-3 text-start">{t.bordereau.designation}</th>
                  <th className="p-3 text-start">{t.essais.supplier}</th>
                  <th className="p-3 text-start">{t.essais.referenceDoc}</th>
                  <th className="p-3 text-start">{t.essais.submissionDate}</th>
                  <th className="p-3 text-start">{t.app.status}</th>
                  <th className="p-3 text-start">{t.app.notes}</th>
                  <th className="p-3 text-end">{t.app.actions}</th>
                </tr>
              </thead>
              <tbody>
                {state.materials.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? m.materialNameAr : m.materialNameFr}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">{m.supplier}</td>
                    <td className="p-3 font-mono-num text-slate-800 dark:text-slate-200 font-medium">
                      {m.referenceDoc}
                    </td>
                    <td className="p-3 font-mono-num text-slate-800 dark:text-slate-200">{formatDateDMY(m.submissionDate)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={m.status} />
                        <select
                          value={m.status}
                          onChange={(e) =>
                            updateMaterialApproval(m.id, {
                              status: e.target.value as MaterialApprovalStatus,
                              approvalDate:
                                e.target.value === 'approuve' ? getTodayISO() : m.approvalDate,
                            })
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        >
                          <option value="en_attente">{t.statuses.en_attente}</option>
                          <option value="approuve">{t.statuses.approuve}</option>
                          <option value="sous_reserve">{t.statuses.sous_reserve}</option>
                          <option value="refuse">{t.statuses.refuse}</option>
                        </select>
                      </div>
                    </td>
                    <td className="p-3 text-slate-500 dark:text-slate-400">{m.notes}</td>
                    <td className="p-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditMat(m)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                          title={t.app.edit}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <ConfirmDeleteButton
                          onConfirm={() => {
                            deleteMaterialApproval(m.id);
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

      {/* Modal Create / Edit Test */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingTest ? t.app.edit : t.essais.newTest}
              </h3>
              <button onClick={() => setShowTestModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveTest} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.essais.testType}</label>
                  <select
                    value={testForm.type}
                    onChange={(e) =>
                      setTestForm({ ...testForm, type: e.target.value as LabTestType })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {Object.entries(t.essais.types).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.app.date}</label>
                  <input
                    type="date"
                    value={testForm.date}
                    onChange={(e) => setTestForm({ ...testForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation} (FR)</label>
                <input
                  value={testForm.titleFr}
                  onChange={(e) => setTestForm({ ...testForm, titleFr: e.target.value })}
                  placeholder="Ex: Essai Proctor / Plaque Voie V2"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.bordereau.designation} (AR)</label>
                <input
                  dir="rtl"
                  value={testForm.titleAr}
                  onChange={(e) => setTestForm({ ...testForm, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.app.location}</label>
                  <input
                    value={testForm.location}
                    onChange={(e) => setTestForm({ ...testForm, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.essais.laboratory}</label>
                  <input
                    value={testForm.laboratory}
                    onChange={(e) => setTestForm({ ...testForm, laboratory: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.essais.measuredValue}</label>
                  <input
                    value={testForm.measuredValue}
                    onChange={(e) => setTestForm({ ...testForm, measuredValue: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.essais.requiredStandard}</label>
                  <input
                    value={testForm.requiredStandard}
                    onChange={(e) =>
                      setTestForm({ ...testForm, requiredStandard: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.status}</label>
                <select
                  value={testForm.status}
                  onChange={(e) =>
                    setTestForm({ ...testForm, status: e.target.value as TestResultStatus })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="planifie">{t.statuses.planifie}</option>
                  <option value="conforme">{t.statuses.conforme}</option>
                  <option value="non_conforme">{t.statuses.non_conforme}</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{testForm.attachmentName || t.essais.attachment}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={handleTestFile}
                    className="hidden"
                  />
                </label>
                {testForm.attachmentName && (
                  <button
                    type="button"
                    onClick={() =>
                      setTestForm({ ...testForm, attachmentName: '', attachmentDataUrl: '' })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={t.app.delete}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{t.app.delete}</span>
                  </button>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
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

      {/* Modal Create / Edit Material */}
      {showMatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingMat ? t.app.edit : t.essais.newMaterial}
              </h3>
              <button onClick={() => setShowMatModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveMat} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Matériau / Produit (FR)</label>
                <input
                  required
                  value={matForm.materialNameFr}
                  onChange={(e) => setMatForm({ ...matForm, materialNameFr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">المادة / المنتوج (AR)</label>
                <input
                  dir="rtl"
                  value={matForm.materialNameAr}
                  onChange={(e) => setMatForm({ ...matForm, materialNameAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.essais.supplier}</label>
                  <input
                    value={matForm.supplier}
                    onChange={(e) => setMatForm({ ...matForm, supplier: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.essais.referenceDoc}</label>
                  <input
                    value={matForm.referenceDoc}
                    onChange={(e) => setMatForm({ ...matForm, referenceDoc: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t.essais.submissionDate}</label>
                  <input
                    type="date"
                    value={matForm.submissionDate}
                    onChange={(e) => setMatForm({ ...matForm, submissionDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t.app.status}</label>
                  <select
                    value={matForm.status}
                    onChange={(e) =>
                      setMatForm({ ...matForm, status: e.target.value as MaterialApprovalStatus })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="en_attente">{t.statuses.en_attente}</option>
                    <option value="approuve">{t.statuses.approuve}</option>
                    <option value="sous_reserve">{t.statuses.sous_reserve}</option>
                    <option value="refuse">{t.statuses.refuse}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t.app.notes}</label>
                <textarea
                  rows={2}
                  value={matForm.notes}
                  onChange={(e) => setMatForm({ ...matForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMatModal(false)}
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
