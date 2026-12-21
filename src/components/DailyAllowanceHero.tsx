import { AlertTriangle, ArrowDownRight, ArrowUpRight, Camera, SlidersHorizontal } from 'lucide-react';
import { CurrencyCode } from '../types/budget';
import { DailyConsumption, formatMoney, MonthlySummary } from '../utils/budgetMath';

interface DailyAllowanceHeroProps {
  summary: MonthlySummary;
  dailyConsumption: DailyConsumption;
  monthlyBudget: number;
  monthlySavingsGoal: number;
  currency: CurrencyCode;
  onAddTransaction: (defaultType: 'expense' | 'income') => void;
  onScanReceipt: () => void;
  onEditLimits: () => void;
}

export function DailyAllowanceHero({
  summary,
  dailyConsumption,
  monthlyBudget,
  monthlySavingsGoal,
  currency,
  onAddTransaction,
  onScanReceipt,
  onEditLimits,
}: DailyAllowanceHeroProps) {
  const clampedPercent = Math.min(100, Math.max(0, summary.usedPercent));
  const roundedPercent = Math.round(summary.usedPercent);

  const heroTitle =
    summary.relationToToday === 'past'
      ? 'Reste final de ce mois'
      : summary.relationToToday === 'future'
        ? 'Dépense autorisée prévue / jour'
        : 'Dépense autorisée aujourd’hui';

  const daysText =
    summary.relationToToday === 'past'
      ? `Mois clôturé · ${summary.totalDays} jours`
      : summary.relationToToday === 'future'
        ? `${summary.totalDays} jours prévus`
        : `${summary.daysRemaining} jour${summary.daysRemaining > 1 ? 's' : ''} restant${summary.daysRemaining > 1 ? 's' : ''}`;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Top kicker + transparent edit trigger */}
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm font-medium text-slate-500">
          {heroTitle}
          <span className="mx-1.5 text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-600">{daysText}</span>
        </div>

        <button
          type="button"
          onClick={onEditLimits}
          className="min-h-[44px] px-3 -mr-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100/80 transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Ajuster le budget</span>
        </button>
      </div>

      {/* Dominant Focal Anchor: Daily Allowance Number */}
      <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <div
          className={`font-display font-extrabold tracking-tight tabular-nums leading-none text-[clamp(2.25rem,6vw,3.5rem)] ${
            summary.isOverBudget ? 'text-rose-600' : 'text-slate-950'
          }`}
        >
          {formatMoney(summary.dailyAllowance, currency)}
        </div>
        {summary.relationToToday !== 'past' && (
          <span className="text-sm font-medium text-slate-500">/ jour</span>
        )}
      </div>

      {/* Explicit State Readout (accessible: never color alone) */}
      <div className="mt-2 text-sm">
        {summary.isOverBudget ? (
          <div className="flex items-start gap-2 text-rose-700 font-medium bg-rose-50 border border-rose-200/80 rounded-xl px-3.5 py-2.5 mt-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>
              Budget dépassé de{' '}
              <strong className="tabular-nums">
                {formatMoney(Math.abs(summary.remainingEnvelope), currency)}
              </strong>{' '}
              après épargne visée ({roundedPercent} % de l’enveloppe utilisée).
            </span>
          </div>
        ) : summary.isWarning80 ? (
          <div className="flex items-start gap-2 text-amber-800 font-medium bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5 mt-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Alerte : tu as utilisé <strong className="tabular-nums">{roundedPercent} %</strong>{' '}
              de ton enveloppe mensuelle disponible. Ralentis pour finir le mois dans le vert.
            </span>
          </div>
        ) : (
          <p className="text-slate-500">
            Il te reste{' '}
            <strong className="font-semibold text-slate-800 tabular-nums">
              {formatMoney(summary.remainingEnvelope, currency)}
            </strong>{' '}
            à dépenser ce mois tout en sécurisant ton épargne de{' '}
            <span className="font-medium text-slate-700 tabular-nums">
              {formatMoney(monthlySavingsGoal, currency)}
            </span>
            .
          </p>
        )}

        {summary.relationToToday === 'current' && dailyConsumption.isDaily80Triggered && (
          <div className="flex items-start gap-2 text-amber-900 text-xs font-medium bg-amber-50/90 border border-amber-200/80 rounded-xl px-3.5 py-2 mt-2.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
            <span className="tabular-nums">
              Budget du jour à {Math.round(dailyConsumption.todayUsedPercent)} % (
              {formatMoney(dailyConsumption.todayExpenses, currency)} dépensés aujourd’hui sur{' '}
              {formatMoney(Math.max(0, dailyConsumption.dailyBudgetStartOfDay), currency)}).
            </span>
          </div>
        )}
      </div>

      {/* Envelope Consumption Bar */}
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
          <span>Enveloppe consommée ({roundedPercent} %)</span>
          <span className="tabular-nums font-medium text-slate-700">
            {formatMoney(summary.totalExpenses, currency)} /{' '}
            {formatMoney(summary.usableEnvelope, currency)}
          </span>
        </div>
        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              summary.isOverBudget
                ? 'bg-rose-600'
                : summary.isWarning80
                  ? 'bg-amber-500'
                  : 'bg-emerald-600'
            }`}
            style={{ width: `${clampedPercent}%` }}
          />
        </div>
      </div>

      {/* Formula Breakdown & Month Snapshot Strip */}
      <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-slate-500">Budget du mois</div>
          <div className="mt-0.5 text-sm sm:text-base font-semibold text-slate-900 tabular-nums">
            {formatMoney(monthlyBudget, currency)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Épargne visée</div>
          <div className="mt-0.5 text-sm sm:text-base font-semibold text-emerald-700 tabular-nums">
            {formatMoney(monthlySavingsGoal, currency)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Dépensé ce mois</div>
          <div
            className={`mt-0.5 text-sm sm:text-base font-semibold tabular-nums ${
              summary.isOverBudget ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatMoney(summary.totalExpenses, currency)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Solde réel (Rev − Dép)</div>
          <div
            className={`mt-0.5 text-sm sm:text-base font-semibold tabular-nums ${
              summary.monthBalance < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatMoney(summary.monthBalance, currency, { signed: true })}
          </div>
        </div>
      </div>

      {/* Quick Primary Actions */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onAddTransaction('expense')}
          className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 active:scale-[0.99] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
        >
          <ArrowDownRight className="w-4 h-4 text-rose-400 shrink-0" />
          <span>Noter dépense</span>
        </button>
        <button
          type="button"
          onClick={() => onAddTransaction('income')}
          className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.99] text-emerald-900 border border-emerald-200/80 text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
        >
          <ArrowUpRight className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Noter revenu</span>
        </button>
        <button
          type="button"
          onClick={onScanReceipt}
          className="col-span-2 sm:col-span-1 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-900 border border-slate-300 text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
        >
          <Camera className="w-4 h-4 text-slate-700 shrink-0" />
          <span>Scanner un reçu</span>
        </button>
      </div>
    </section>
  );
}
