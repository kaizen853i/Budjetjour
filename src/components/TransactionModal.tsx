import React, { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { CURRENCY_MAP } from '../data/currencies';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/defaults';
import {
  CategoryId,
  CurrencyCode,
  ExpenseCategoryId,
  Transaction,
  TransactionType,
} from '../types/budget';
import { CategoryIcon } from './CategoryIcon';

interface TransactionModalProps {
  isOpen: boolean;
  initialType: TransactionType;
  editingTransaction: Transaction | null;
  activeMonthKey: string;
  currency: CurrencyCode;
  onClose: () => void;
  onOpenScanner?: () => void;
  onSave: (payload: {
    id?: string;
    type: TransactionType;
    amount: number;
    category: CategoryId;
    label: string;
    date: string;
    makeRecurring: boolean;
  }) => void;
}

function getDefaultDateForMonth(monthKey: string): string {
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (monthKey === currentKey) {
    return `${monthKey}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${monthKey}-01`;
}

export function TransactionModal({
  isOpen,
  initialType,
  editingTransaction,
  activeMonthKey,
  currency,
  onClose,
  onOpenScanner,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<CategoryId>('alimentation');
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(getDefaultDateForMonth(activeMonthKey));
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setLabel(editingTransaction.label);
      setDate(editingTransaction.date);
      setMakeRecurring(false);
    } else {
      setType(initialType);
      setAmountStr('');
      setCategory(initialType === 'expense' ? 'alimentation' : 'salaire');
      setLabel('');
      setDate(getDefaultDateForMonth(activeMonthKey));
      setMakeRecurring(false);
    }
    setError('');
  }, [isOpen, initialType, editingTransaction, activeMonthKey]);

  if (!isOpen) return null;

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const currencyInfo = CURRENCY_MAP[currency];

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const list = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
    if (nextType === 'income') {
      setMakeRecurring(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(amountStr.replace(',', '.').replace(/\s+/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Entre un montant supérieur à 0.');
      return;
    }
    const cleanLabel =
      label.trim() ||
      categories.find((c) => c.id === category)?.label ||
      (type === 'expense' ? 'Dépense' : 'Revenu');

    onSave({
      id: editingTransaction?.id,
      type,
      amount: parsed,
      category,
      label: cleanLabel,
      date: date || getDefaultDateForMonth(activeMonthKey),
      makeRecurring: type === 'expense' && !editingTransaction && makeRecurring,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? 'Modifier opération' : 'Nouvelle opération'}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {editingTransaction ? 'Modifier l’opération' : 'Nouvelle opération'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Segmented control Expense vs Income */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[42px] text-sm font-medium rounded-lg transition-all ${
                type === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dépense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[42px] text-sm font-medium rounded-lg transition-all ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Revenu
            </button>
          </div>

          {type === 'expense' && !editingTransaction && onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Camera className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Scanner un reçu (OCR automatique)</span>
            </button>
          )}

          {/* Amount */}
          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 mb-1.5">
              Montant ({currencyInfo.symbol})
            </label>
            <input
              id="tx-amount"
              type="number"
              inputMode="decimal"
              step={currencyInfo.decimals === 0 ? '1' : '0.01'}
              min="0"
              autoFocus
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder={currencyInfo.decimals === 0 ? 'Ex : 5000' : 'Ex : 24.50'}
              className="w-full h-12 px-4 rounded-xl border border-slate-300 text-lg font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </div>

          {/* Label + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tx-label" className="block text-xs font-medium text-slate-600 mb-1.5">
                Libellé (optionnel)
              </label>
              <input
                id="tx-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={type === 'expense' ? 'Ex : Marché, Taxi...' : 'Ex : Salaire, Prime...'}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Category Grid */}
          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">Catégorie</div>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id as ExpenseCategoryId)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1 transition-all ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <CategoryIcon category={cat.id} className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-full">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional make recurring toggle for new expenses */}
          {type === 'expense' && !editingTransaction && (
            <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
              <input
                type="checkbox"
                checked={makeRecurring}
                onChange={(e) => setMakeRecurring(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span className="text-sm text-slate-700">
                Répéter automatiquement chaque mois (dépense récurrente)
              </span>
            </label>
          )}

          {error && <p className="text-sm text-rose-600 font-medium">{error}</p>}

          <div className="pt-1 flex items-center gap-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium transition-colors"
            >
              {editingTransaction ? 'Enregistrer' : 'Ajouter'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
