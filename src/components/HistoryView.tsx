import { useState } from 'react';
import { CurrencyCode, Transaction, TransactionType } from '../types/budget';
import { formatMoney, getSixMonthSeries } from '../utils/budgetMath';
import { BudgetState } from '../types/budget';
import { TransactionListCard } from './TransactionListCard';

interface HistoryViewProps {
  state: BudgetState;
  activeMonthKey: string;
  monthLabel: string;
  currency: CurrencyCode;
  monthTransactions: Transaction[];
  onSelectMonth: (monthKey: string) => void;
  onAddTransaction: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export function HistoryView({
  state,
  activeMonthKey,
  monthLabel,
  currency,
  monthTransactions,
  onSelectMonth,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: HistoryViewProps) {
  const series = getSixMonthSeries(state, activeMonthKey);
  const [focusedKey, setFocusedKey] = useState<string>(activeMonthKey);

  const focusedPoint =
    series.find((s) => s.monthKey === focusedKey) ?? series[series.length - 1];

  const maxVal = Math.max(
    1,
    ...series.flatMap((s) => [s.income, s.expense])
  );

  return (
    <div className="space-y-6">
      {/* 6-month Income vs Expense Bar Chart */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Revenus contre dépenses (6 mois)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Touche ou clique un mois pour voir le détail ou y accéder.
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
              Revenus
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
              Dépenses
            </span>
          </div>
        </div>

        {/* Focused month numeric readout */}
        {focusedPoint && (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500">{focusedPoint.fullLabel}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
                <span className="text-emerald-700 font-semibold">
                  Revenus : {formatMoney(focusedPoint.income, currency)}
                </span>
                <span className="text-rose-600 font-semibold">
                  Dépenses : {formatMoney(focusedPoint.expense, currency)}
                </span>
                <span
                  className={`font-semibold ${
                    focusedPoint.balance < 0 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  Solde : {formatMoney(focusedPoint.balance, currency, { signed: true })}
                </span>
              </div>
            </div>

            {focusedPoint.monthKey !== activeMonthKey && (
              <button
                type="button"
                onClick={() => onSelectMonth(focusedPoint.monthKey)}
                className="min-h-[38px] px-3 rounded-lg bg-slate-950 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Ouvrir ce mois
              </button>
            )}
          </div>
        )}

        {/* Crisp Responsive Bar Chart */}
        <div className="mt-6">
          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4 pb-2 border-b border-slate-100">
            {series.map((point) => {
              const incHeight = Math.max(point.income > 0 ? 4 : 0, Math.round((point.income / maxVal) * 100));
              const expHeight = Math.max(point.expense > 0 ? 4 : 0, Math.round((point.expense / maxVal) * 100));
              const isSelected = point.monthKey === focusedPoint?.monthKey;

              return (
                <button
                  key={point.monthKey}
                  type="button"
                  onClick={() => setFocusedKey(point.monthKey)}
                  className={`h-full flex flex-col justify-end items-center rounded-xl p-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 flex-1">
                    <div
                      className="w-3.5 sm:w-5 bg-emerald-600 rounded-t-md transition-all duration-300"
                      style={{ height: `${incHeight}%` }}
                      title={`Revenus ${point.fullLabel}: ${formatMoney(point.income, currency)}`}
                    />
                    <div
                      className="w-3.5 sm:w-5 bg-rose-500 rounded-t-md transition-all duration-300"
                      style={{ height: `${expHeight}%` }}
                      title={`Dépenses ${point.fullLabel}: ${formatMoney(point.expense, currency)}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 mt-2 text-center">
            {series.map((point) => {
              const isSelected = point.monthKey === focusedPoint?.monthKey;
              return (
                <button
                  key={point.monthKey}
                  type="button"
                  onClick={() => setFocusedKey(point.monthKey)}
                  className={`py-1 text-xs font-medium rounded-md transition-colors ${
                    isSelected ? 'text-slate-950 font-bold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {point.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Month's transactions */}
      <TransactionListCard
        transactions={monthTransactions}
        currency={currency}
        monthLabel={monthLabel}
        onAdd={onAddTransaction}
        onEdit={onEditTransaction}
        onDelete={onDeleteTransaction}
      />
    </div>
  );
}
