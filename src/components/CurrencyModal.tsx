import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import { CURRENCIES, CURRENCY_MAP, getSuggestedRate } from '../data/currencies';
import { CurrencyCode } from '../types/budget';
import { formatMoney, roundForCurrency } from '../utils/budgetMath';

interface CurrencyModalProps {
  isOpen: boolean;
  currentCurrency: CurrencyCode;
  sampleBudget: number;
  onClose: () => void;
  onConfirm: (nextCurrency: CurrencyCode, conversionRate: number | null) => void;
}

export function CurrencyModal({
  isOpen,
  currentCurrency,
  sampleBudget,
  onClose,
  onConfirm,
}: CurrencyModalProps) {
  const [selected, setSelected] = useState<CurrencyCode>(currentCurrency);
  const [convertAmounts, setConvertAmounts] = useState(true);
  const [rateStr, setRateStr] = useState('1');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSelected(currentCurrency);
    setConvertAmounts(true);
    setRateStr('1');
    setError('');
  }, [isOpen, currentCurrency]);

  if (!isOpen) return null;

  const handleSelectCurrency = (code: CurrencyCode) => {
    setSelected(code);
    setError('');
    if (code === currentCurrency) {
      setRateStr('1');
    } else {
      const suggested = getSuggestedRate(currentCurrency, code);
      setRateStr(String(suggested));
    }
  };

  const parsedRate = Number(rateStr.replace(',', '.').replace(/\s+/g, ''));
  const isChanged = selected !== currentCurrency;
  const previewBudget =
    isChanged && convertAmounts && Number.isFinite(parsedRate) && parsedRate > 0
      ? roundForCurrency(sampleBudget * parsedRate, selected)
      : sampleBudget;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isChanged) {
      onClose();
      return;
    }
    if (convertAmounts) {
      if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
        setError('Indique un taux de conversion positif (ex : 655.96 ou 0.0015).');
        return;
      }
      onConfirm(selected, parsedRate);
    } else {
      onConfirm(selected, null);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Choisir une devise"
    >
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Devise & conversion (16 devises)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Devise actuelle : {CURRENCY_MAP[currentCurrency].name} ({currentCurrency})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 16 currencies grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CURRENCIES.map((cur) => {
              const active = selected === cur.code;
              return (
                <button
                  key={cur.code}
                  type="button"
                  onClick={() => handleSelectCurrency(cur.code)}
                  className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                    active
                      ? 'border-slate-950 bg-slate-950 text-white'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span>{cur.code}</span>
                      <span className={active ? 'text-emerald-300' : 'text-slate-500'}>
                        {cur.symbol}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {cur.name}
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 shrink-0 text-emerald-400" />}
                </button>
              );
            })}
          </div>

          {/* Conversion options when currency changes */}
          {isChanged && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-3.5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertAmounts}
                  onChange={(e) => setConvertAmounts(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span className="text-sm text-slate-800">
                  <strong>Convertir tous mes montants existants</strong> (budget, dépenses,
                  revenus, limites et projet) avec un taux de change.
                </span>
              </label>

              {convertAmounts && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                    <span className="font-medium tabular-nums">1 {currentCurrency} =</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={rateStr}
                      onChange={(e) => setRateStr(e.target.value)}
                      className="w-36 h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <span className="font-medium">{selected}</span>
                    <button
                      type="button"
                      onClick={() => setRateStr(String(getSuggestedRate(currentCurrency, selected)))}
                      className="text-xs text-emerald-700 hover:text-emerald-800 font-medium inline-flex items-center gap-1 ml-auto"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Taux indicatif</span>
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 tabular-nums">
                    Aperçu sur ton budget mensuel :{' '}
                    <span className="font-medium">{formatMoney(sampleBudget, currentCurrency)}</span>
                    {' → '}
                    <span className="font-semibold text-slate-900">
                      {formatMoney(previewBudget, selected)}
                    </span>
                  </div>
                </div>
              )}

              {!convertAmounts && (
                <p className="text-xs text-slate-600">
                  Les nombres existants resteront identiques, seule la monnaie affichée deviendra{' '}
                  {selected}.
                </p>
              )}
            </div>
          )}

          {error && <p className="text-sm text-rose-600 font-medium">{error}</p>}

          <div className="flex items-center gap-3 pt-1 pb-safe">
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
              {isChanged ? `Passer en ${selected}` : 'Fermer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
