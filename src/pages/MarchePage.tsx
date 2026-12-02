import React, { useState } from 'react';
import { Briefcase, Building2, Pencil, Save, ShieldCheck, Users, X } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import { useI18n } from '../hooks/useI18n';
import { getContractDates } from '../lib/calculations';
import { formatCurrencyDH, formatDateDMY } from '../lib/formatters';

export const MarchePage: React.FC = () => {
  const { state, updateSettings, addToast } = useProject();
  const { t } = useI18n();
  const { commencementDate, contractualEndDate } = getContractDates(state.settings);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...state.settings });

  const totalOfficialHT =
    state.lots.reduce((s, l) => s + l.officialTotalHT, 0) +
    state.articles
      .filter((a) => a.isNewPrice)
      .reduce((s, a) => s + a.qtyMarket * a.puHT, 0);
  const tvaAmount = totalOfficialHT * state.settings.tvaRate;
  const totalTTC = totalOfficialHT + tvaAmount;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const osChanged =
      form.osDate !== state.settings.osDate ||
      form.durationMonths !== state.settings.durationMonths;
    updateSettings(form, osChanged);
    setEditing(false);
    addToast(t.app.saved);
  };

  return (
    <div className="space-y-4 animate-page-in max-w-6xl">
      <div className="flex justify-end">
        {!editing ? (
          <button
            onClick={() => {
              setForm({ ...state.settings });
              setEditing(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#0f2942] text-white hover:bg-[#173a5c]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{t.app.edit}</span>
          </button>
        ) : (
          <button
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t.app.cancel}</span>
          </button>
        )}
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">N° Marché</label>
              <input
                value={form.marcheNo}
                onChange={(e) => setForm({ ...form, marcheNo: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Appel d'offres</label>
              <input
                value={form.aoRef}
                onChange={(e) => setForm({ ...form, aoRef: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Maître d'ouvrage</label>
              <input
                value={form.maitreOuvrage}
                onChange={(e) => setForm({ ...form, maitreOuvrage: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Entreprise titulaire</label>
              <input
                value={form.entreprise}
                onChange={(e) => setForm({ ...form, entreprise: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Objet du marché</label>
            <input
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold mb-1">{t.dashboard.osLabel}</label>
              <input
                type="date"
                value={form.osDate}
                onChange={(e) => setForm({ ...form, osDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t.settings.durationMonths}</label>
              <input
                type="number"
                min={1}
                value={form.durationMonths}
                onChange={(e) => setForm({ ...form, durationMonths: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Délai de garantie ({t.app.months})</label>
              <input
                type="number"
                min={0}
                value={form.delaiGarantieMonths}
                onChange={(e) =>
                  setForm({ ...form, delaiGarantieMonths: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">{t.marche.penalties}</label>
              <input
                value={form.penaltyPerDayRate}
                onChange={(e) => setForm({ ...form, penaltyPerDayRate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t.marche.definitiveBond}</label>
              <input
                value={form.cautionDefinitive}
                onChange={(e) => setForm({ ...form, cautionDefinitive: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">BET</label>
              <input
                value={form.intervenants.bet}
                onChange={(e) =>
                  setForm({
                    ...form,
                    intervenants: { ...form.intervenants, bet: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Concessionnaires</label>
              <input
                value={form.intervenants.concessionnaires}
                onChange={(e) =>
                  setForm({
                    ...form,
                    intervenants: { ...form.intervenants, concessionnaires: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Topographe</label>
              <input
                value={form.intervenants.topographe}
                onChange={(e) =>
                  setForm({
                    ...form,
                    intervenants: { ...form.intervenants, topographe: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Laboratoire</label>
              <input
                value={form.intervenants.laboratoire}
                onChange={(e) =>
                  setForm({
                    ...form,
                    intervenants: { ...form.intervenants, laboratoire: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700"
            >
              <Save className="h-4 w-4" />
              <span>{t.app.save}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Contract Identification */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Briefcase className="h-4.5 w-4.5 text-orange-600" />
              <span>{t.marche.contractInfo}</span>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">N° Marché</dt>
                <dd className="font-bold font-mono-num">{state.settings.marcheNo}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Appel d'offres</dt>
                <dd className="font-semibold font-mono-num">{state.settings.aoRef}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Maître d'ouvrage</dt>
                <dd className="font-bold text-end">{state.settings.maitreOuvrage}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Entreprise titulaire</dt>
                <dd className="font-bold text-end">{state.settings.entreprise}</dd>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <dt className="text-slate-500 mb-1">Objet du marché</dt>
                <dd className="font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                  {state.settings.projectName}
                </dd>
              </div>
            </dl>
          </section>

          {/* Financial & Deadlines */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Building2 className="h-4.5 w-4.5 text-emerald-600" />
              <span>{t.marche.financialInfo}</span>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">{t.marche.ht}</dt>
                <dd className="font-bold font-mono-num">{formatCurrencyDH(totalOfficialHT)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">{t.marche.tva}</dt>
                <dd className="font-semibold font-mono-num">{formatCurrencyDH(tvaAmount)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-sm font-bold text-[#0f2942] dark:text-emerald-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                <dt>{t.marche.ttc}</dt>
                <dd className="font-mono-num">{formatCurrencyDH(totalTTC)}</dd>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <dt className="text-slate-500">{t.dashboard.osLabel}</dt>
                <dd className="font-mono-num font-semibold">{formatDateDMY(state.settings.osDate)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">{t.dashboard.commencementLabel} (OS + 1j)</dt>
                <dd className="font-mono-num font-semibold">{formatDateDMY(commencementDate)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">
                  {t.dashboard.endLabel} ({state.settings.durationMonths} {t.app.months})
                </dt>
                <dd className="font-mono-num font-bold text-orange-600 dark:text-orange-400">
                  {formatDateDMY(contractualEndDate)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Clauses CPS */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              <ShieldCheck className="h-4.5 w-4.5 text-sky-600" />
              <span>{t.marche.clauses}</span>
            </div>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-bold text-slate-700 dark:text-slate-300">{t.marche.penalties}</dt>
                <dd className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.penaltyPerDayRate}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-slate-700 dark:text-slate-300">
                  {t.marche.definitiveBond}
                </dt>
                <dd className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.cautionDefinitive}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-slate-700 dark:text-slate-300">
                  {t.marche.guaranteeRetention}
                </dt>
                <dd className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {Math.round(state.settings.retenueGarantieRate * 100)}% sur chaque acompte,
                  plafonnée à {Math.round(state.settings.retenueGarantieCapRate * 100)}% du montant
                  initial du marché.
                </dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {t.marche.provisionalAcceptance}
                  </div>
                  <div className="text-slate-700 dark:text-slate-300 mt-0.5 font-mono-num">
                    À l'achèvement complet des travaux + essais conformes (prévue:{' '}
                    {formatDateDMY(contractualEndDate)}).
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {t.marche.finalAcceptance}
                  </div>
                  <div className="text-slate-700 dark:text-slate-300 mt-0.5 font-mono-num">
                    À l'expiration du délai de garantie de {state.settings.delaiGarantieMonths}{' '}
                    {t.app.months} après la réception provisoire.
                  </div>
                </div>
              </div>
            </dl>
          </section>

          {/* Intervenants */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Users className="h-4.5 w-4.5 text-indigo-600" />
              <span>{t.marche.intervenants}</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  Bureau d'études (BET)
                </div>
                <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.intervenants.bet}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="font-bold text-slate-800 dark:text-slate-200">Concessionnaires</div>
                <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.intervenants.concessionnaires}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="font-bold text-slate-800 dark:text-slate-200">Topographe</div>
                <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.intervenants.topographe}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="font-bold text-slate-800 dark:text-slate-200">Laboratoire</div>
                <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {state.settings.intervenants.laboratoire}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
