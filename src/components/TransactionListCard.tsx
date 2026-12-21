import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CATEGORY_MAP } from '../data/defaults';
import { CurrencyCode, Transaction, TransactionType } from '../types/budget';
import { formatDateShortFr, formatMoney } from '../utils/budgetMath';
import { CategoryIcon } from './CategoryIcon';

interface TransactionListCardProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  monthLabel: string;
  onAdd: (type: TransactionType) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export function TransactionListCard({
  transactions,
  currency,
  monthLabel,
  onAdd,
  onEdit,
  onDelete,
}: TransactionListCardProps) {
  const [filter, setFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      .filter((t) => (filter === 'all' ? true : t.type === filter))
      .filter((t) => {
        if (!q) return true;
        const catLabel = CATEGORY_MAP[t.category]?.label.toLowerCase() ?? '';
        return t.label.toLowerCase().includes(q) || catLabel.includes(q);
      });
  }, [transactions, filter, query]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
            Opérations de {monthLabel}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {transactions.length} mouvement{transactions.length > 1 ? 's' : ''} enregistré
            {transactions.length > 1 ? 's' : ''}
          </p>
        </div>

        {/* Segmented filter tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'all', label: 'Tout' },
              { id: 'expense', label: 'Dépenses' },
              { id: 'income', label: 'Revenus' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search bar when there are items */}
      {transactions.length > 3 && (
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom ou catégorie..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-colors"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-slate-500">
            {transactions.length === 0
              ? 'Aucune opération enregistrée pour ce mois.'
              : 'Aucune opération ne correspond à ce filtre.'}
          </p>
          {transactions.length === 0 && (
            <button
              type="button"
              onClick={() => onAdd('expense')}
              className="mt-3 min-h-[44px] px-4 rounded-xl bg-slate-950 text-white text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter une opération</span>
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filtered.map((tx) => {
            const cat = CATEGORY_MAP[tx.category];
            const isIncome = tx.type === 'income';
            return (
              <li
                key={tx.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isIncome
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <CategoryIcon category={tx.category} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{tx.label}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <span>{cat?.label ?? tx.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateShortFr(tx.date)}</span>
                      {tx.recurringId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-indigo-600 font-medium">Récurrent</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                  <span
                    className={`text-sm font-semibold tabular-nums whitespace-nowrap mr-1 ${
                      isIncome ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {formatMoney(isIncome ? tx.amount : -tx.amount, currency, { signed: true })}
                  </span>

                  <button
                    type="button"
                    onClick={() => onEdit(tx)}
                    aria-label={`Modifier ${tx.label}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    aria-label={`Supprimer ${tx.label}`}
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
  );
}
