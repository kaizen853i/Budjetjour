import React, { useState } from 'react';
import { Check, Pause, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { CURRENCY_MAP } from '../data/currencies';
import { EXPENSE_CATEGORIES } from '../data/defaults';
import {
  CurrencyCode,
  ExpenseCategoryId,
  RecurringExpense,
} from '../types/budget';
import { formatMoney, MonthlySummary } from '../utils/budgetMath';
import { CategoryIcon } from './CategoryIcon';

interface LimitsAndRecurringViewProps {
  currency: CurrencyCode;
  monthlyBudget: number;
  monthlySavingsGoal: number;
  categoryLimits: Partial<Record<ExpenseCategoryId, number>>;
  recurringExpenses: RecurringExpense[];
  summary: MonthlySummary;
  monthLabel: string;
  onUpdateGlobalLimits: (monthlyBudget: number, monthlySavingsGoal: number) => void;
  onUpdateCategoryLimit: (category: ExpenseCategoryId, limit: number | undefined) => void;
  onAddRecurring: (payload: {
    label: string;
    amount: number;
    category: ExpenseCategoryId;
    dayOfMonth: number;
  }) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
}

export function LimitsAndRecurringView({
  currency,
  monthlyBudget,
  monthlySavingsGoal,
  categoryLimits,
  recurringExpenses,
  summary,
  monthLabel,
  onUpdateGlobalLimits,
  onUpdateCategoryLimit,
  onAddRecurring,
  onToggleRecurring,
  onDeleteRecurring,
}: LimitsAndRecurringViewProps) {
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget));
  const [savingsInput, setSavingsInput] = useState(String(monthlySavingsGoal));
  const [savedFeedback, setSavedFeedback] = useState(false);

  // Sync local inputs if currency conversion updated parent state
  React.useEffect(() => {
    setBudgetInput(String(monthlyBudget));
    setSavingsInput(String(monthlySavingsGoal));
  }, [monthlyBudget, monthlySavingsGoal]);

  // Recurring form state
  const [showRecForm, setShowRecForm] = useState(false);
  const [recLabel, setRecLabel] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState<ExpenseCategoryId>('factures');
  const [recDay, setRecDay] = useState('5');
  const [recError, setRecError] = useState('');

  const curInfo = CURRENCY_MAP[currency];

  const handleSaveGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    const b = Math.max(0, Number(budgetInput.replace(',', '.')) || 0);
    const s = Math.max(0, Number(savingsInput.replace(',', '.')) || 0);
    onUpdateGlobalLimits(b, s);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleCreateRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount.replace(',', '.'));
    const day = Math.min(28, Math.max(1, Math.round(Number(recDay) || 1)));
    if (!recLabel.trim()) {
      setRecError('Donne un nom à cette dépense (ex : Loyer).');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setRecError('Entre un montant supérieur à 0.');
      return;
    }
    onAddRecurring({
      label: recLabel.trim(),
      amount: amt,
      category: recCategory,
      dayOfMonth: day,
    });
    setRecLabel('');
    setRecAmount('');
    setRecDay('5');
    setRecError('');
    setShowRecForm(false);
  };

  const totalRecurringActive = recurringExpenses
    .filter((r) => r.active)
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-6">
      {/* 1. Budget global & objectif d'épargne */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Budget global & épargne mensuelle
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Ta dépense autorisée par jour est calculée sur (Budget − Épargne − Dépenses) ÷ Jours restants.
        </p>

        <form onSubmit={handleSaveGlobal} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
          <div>
            <label htmlFor="global-budget" className="block text-xs font-medium text-slate-600 mb-1.5">
              Budget mensuel ({curInfo.symbol})
            </label>
            <input
              id="global-budget"
              type="number"
              inputMode="decimal"
              min="0"
              step={curInfo.decimals === 0 ? '1' : '0.01'}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label htmlFor="global-savings" className="block text-xs font-medium text-slate-600 mb-1.5">
              Épargne visée / mois ({curInfo.symbol})
            </label>
            <input
              id="global-savings"
              type="number"
              inputMode="decimal"
              min="0"
              step={curInfo.decimals === 0 ? '1' : '0.01'}
              value={savingsInput}
              onChange={(e) => setSavingsInput(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {savedFeedback ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Enregistré</span>
              </>
            ) : (
              <span>Mettre à jour</span>
            )}
          </button>
        </form>
      </section>

      {/* 2. Limites par catégorie */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Limites par catégorie
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Suivi sur {monthLabel} · les barres passent en rouge en cas de dépassement.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {EXPENSE_CATEGORIES.map((cat) => {
            const catId = cat.id as ExpenseCategoryId;
            const spent = summary.expensesByCategory[catId] ?? 0;
            const limit = categoryLimits[catId];
            const hasLimit = typeof limit === 'number' && limit > 0;
            const ratio = hasLimit ? (spent / limit) * 100 : 0;
            const exceeded = hasLimit && spent > limit;
            const warning = hasLimit && !exceeded && ratio >= 80;

            return (
              <div key={cat.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <CategoryIcon category={cat.id} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {cat.label}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Dépensé :{' '}
                        <span className={exceeded ? 'text-rose-600 font-semibold' : 'text-slate-700 font-medium'}>
                          {formatMoney(spent, currency)}
                        </span>
                        {exceeded && (
                          <span className="text-rose-600 font-semibold">
                            {' '}
                            · Dépassé de {formatMoney(spent - limit, currency)}
                          </span>
                        )}
                        {warning && (
                          <span className="text-amber-700 font-medium">
                            {' '}
                            · {Math.round(ratio)} % utilisé
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Inline editable limit input */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label htmlFor={`lim-${cat.id}`} className="sr-only">
                      Limite {cat.label}
                    </label>
                    <input
                      id={`lim-${cat.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step={curInfo.decimals === 0 ? '500' : '1'}
                      value={hasLimit ? String(limit) : ''}
                      placeholder="Aucune"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          onUpdateCategoryLimit(catId, undefined);
                        } else {
                          const num = Number(val);
                          if (Number.isFinite(num) && num >= 0) {
                            onUpdateCategoryLimit(catId, num);
                          }
                        }
                      }}
                      className="w-28 sm:w-32 h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-right text-sm font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <span className="text-xs text-slate-500 w-10">{curInfo.symbol}</span>
                  </div>
                </div>

                {hasLimit && (
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        exceeded
                          ? 'bg-rose-600'
                          : warning
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, ratio)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Dépenses récurrentes automatisées */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Repeat className="w-4 h-4 text-indigo-600" />
              <span>Dépenses récurrentes automatiques</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Ajoutées automatiquement chaque mois · Total actif :{' '}
              <strong className="text-slate-800">{formatMoney(totalRecurringActive, currency)}</strong> / mois
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowRecForm((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter une charge fixe</span>
          </button>
        </div>

        {showRecForm && (
          <form
            onSubmit={handleCreateRecurring}
            className="mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rec-label" className="block text-xs font-medium text-slate-600 mb-1">
                  Nom (loyer, Netflix, internet...)
                </label>
                <input
                  id="rec-label"
                  type="text"
                  value={recLabel}
                  onChange={(e) => setRecLabel(e.target.value)}
                  placeholder="Ex : Loyer studio"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label htmlFor="rec-amount" className="block text-xs font-medium text-slate-600 mb-1">
                  Montant ({curInfo.symbol})
                </label>
                <input
                  id="rec-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step={curInfo.decimals === 0 ? '1' : '0.01'}
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  placeholder="Ex : 85000"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rec-cat" className="block text-xs font-medium text-slate-600 mb-1">
                  Catégorie
                </label>
                <select
                  id="rec-cat"
                  value={recCategory}
                  onChange={(e) => setRecCategory(e.target.value as ExpenseCategoryId)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rec-day" className="block text-xs font-medium text-slate-600 mb-1">
                  Jour du mois (1 à 28)
                </label>
                <input
                  id="rec-day"
                  type="number"
                  min="1"
                  max="28"
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            {recError && <p className="text-xs text-rose-600 font-medium">{recError}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowRecForm(false)}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-slate-950 text-white text-xs font-medium hover:bg-slate-800"
              >
                Enregistrer et appliquer
              </button>
            </div>
          </form>
        )}

        {recurringExpenses.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            Aucune dépense récurrente configurée pour le moment.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recurringExpenses.map((rec) => {
              const cat = EXPENSE_CATEGORIES.find((c) => c.id === rec.category);
              return (
                <li
                  key={rec.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        rec.active
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <CategoryIcon category={rec.category} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          rec.active ? 'text-slate-900' : 'text-slate-400 line-through'
                        }`}
                      >
                        {rec.label}
                      </div>
                      <div className="text-xs text-slate-500">
                        {cat?.label} · Le {rec.dayOfMonth} de chaque mois ·{' '}
                        {rec.active ? 'Actif' : 'En pause'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-sm font-semibold tabular-nums text-slate-900 mr-1">
                      {formatMoney(rec.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleRecurring(rec.id)}
                      aria-label={rec.active ? 'Mettre en pause' : 'Activer'}
                      title={rec.active ? 'Mettre en pause' : 'Activer'}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                    >
                      {rec.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecurring(rec.id)}
                      aria-label={`Supprimer ${rec.label}`}
                      className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
