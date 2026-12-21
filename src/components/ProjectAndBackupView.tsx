import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Target, Upload } from 'lucide-react';
import { CURRENCY_MAP } from '../data/currencies';
import { BudgetState, CurrencyCode, LongTermProject } from '../types/budget';
import { decodeBackupCode, encodeBackupCode, formatMoney } from '../utils/budgetMath';

interface ProjectAndBackupViewProps {
  state: BudgetState;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  onUpdateProject: (project: LongTermProject) => void;
  onRestoreState: (nextState: BudgetState) => void;
  onResetToEmpty: () => void;
  onResetToDemo: () => void;
}

export function ProjectAndBackupView({
  state,
  currency,
  monthlySavingsGoal,
  onUpdateProject,
  onRestoreState,
  onResetToEmpty,
  onResetToDemo,
}: ProjectAndBackupViewProps) {
  const { project } = state;
  const curInfo = CURRENCY_MAP[currency];

  const [name, setName] = useState(project.name);
  const [targetStr, setTargetStr] = useState(String(project.targetAmount));
  const [savedStr, setSavedStr] = useState(String(project.savedAmount));
  const [contribStr, setContribStr] = useState('');
  const [projectSavedToast, setProjectSavedToast] = useState(false);

  // Backup state
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [restoreSuccess, setRestoreSuccess] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setName(project.name);
    setTargetStr(String(project.targetAmount));
    setSavedStr(String(project.savedAmount));
  }, [project]);

  const targetVal = Math.max(0, Number(targetStr.replace(',', '.')) || 0);
  const savedVal = Math.max(0, Number(savedStr.replace(',', '.')) || 0);
  const remaining = Math.max(0, targetVal - savedVal);
  const progressPercent = targetVal > 0 ? Math.min(100, (savedVal / targetVal) * 100) : 0;

  const monthlyEffort =
    typeof project.monthlyContributionOverride === 'number' &&
    project.monthlyContributionOverride > 0
      ? project.monthlyContributionOverride
      : monthlySavingsGoal;

  const monthsRemaining =
    remaining === 0
      ? 0
      : monthlyEffort > 0
        ? Math.ceil(remaining / monthlyEffort)
        : null;

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProject({
      ...project,
      name: name.trim() || 'Mon projet',
      targetAmount: targetVal,
      savedAmount: savedVal,
    });
    setProjectSavedToast(true);
    setTimeout(() => setProjectSavedToast(false), 1800);
  };

  const handleQuickContribute = (e: React.FormEvent) => {
    e.preventDefault();
    const add = Number(contribStr.replace(',', '.'));
    if (!Number.isFinite(add) || add <= 0) return;
    const nextSaved = savedVal + add;
    setSavedStr(String(nextSaved));
    onUpdateProject({
      ...project,
      name: name.trim() || project.name,
      targetAmount: targetVal,
      savedAmount: nextSaved,
    });
    setContribStr('');
  };

  const handleGenerateCode = () => {
    const code = encodeBackupCode(state);
    setGeneratedCode(code);
    setCopied(false);
  };

  const handleCopyCode = async () => {
    const code = generatedCode || encodeBackupCode(state);
    if (!generatedCode) setGeneratedCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: select textarea manually if clipboard API restricted
      setCopied(false);
    }
  };

  const handleRestore = (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreError('');
    setRestoreSuccess(false);
    try {
      const decoded = decodeBackupCode(restoreInput);
      onRestoreState(decoded);
      setRestoreInput('');
      setRestoreSuccess(true);
      setTimeout(() => setRestoreSuccess(false), 3000);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Impossible de lire ce code de sauvegarde.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Long-term Project Tracker */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-700" />
              <span>Projet à long terme</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Suis ta cagnotte et estime le nombre de mois avant d’atteindre ton objectif.
            </p>
          </div>
        </div>

        {/* Project Progress Visual */}
        <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="font-display font-bold text-base text-slate-900">
              {project.name}
            </div>
            <div className="text-sm font-semibold tabular-nums text-emerald-700">
              {Math.round(progressPercent)} % atteint
            </div>
          </div>

          <div className="h-3 w-full bg-slate-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
            <span>
              Cagnotte :{' '}
              <strong className="text-slate-900">{formatMoney(savedVal, currency)}</strong> /{' '}
              {formatMoney(targetVal, currency)}
            </span>
            <span>
              {monthsRemaining === 0 ? (
                <strong className="text-emerald-700">Objectif atteint !</strong>
              ) : monthsRemaining === null ? (
                <span>Fixe une épargne mensuelle pour estimer la durée</span>
              ) : (
                <span>
                  Estimation :{' '}
                  <strong className="text-slate-900">
                    {monthsRemaining} mois restant{monthsRemaining > 1 ? 's' : ''}
                  </strong>{' '}
                  (à {formatMoney(monthlyEffort, currency)}/mois)
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Quick contribution */}
        <form onSubmit={handleQuickContribute} className="mt-4 flex items-center gap-2.5">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step={curInfo.decimals === 0 ? '100' : '1'}
            value={contribStr}
            onChange={(e) => setContribStr(e.target.value)}
            placeholder={`Ajouter à la cagnotte (${curInfo.symbol})`}
            className="flex-1 h-11 px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap transition-colors"
          >
            + Verser
          </button>
        </form>

        {/* Edit Project Parameters */}
        <form onSubmit={handleSaveProject} className="mt-5 pt-5 border-t border-slate-100 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="proj-name" className="block text-xs font-medium text-slate-600 mb-1">
                Nom du projet
              </label>
              <input
                id="proj-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Moto, Voyage..."
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="proj-target" className="block text-xs font-medium text-slate-600 mb-1">
                Montant visé ({curInfo.symbol})
              </label>
              <input
                id="proj-target"
                type="number"
                inputMode="decimal"
                min="0"
                step={curInfo.decimals === 0 ? '1' : '0.01'}
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="proj-saved" className="block text-xs font-medium text-slate-600 mb-1">
                Déjà épargné ({curInfo.symbol})
              </label>
              <input
                id="proj-saved"
                type="number"
                inputMode="decimal"
                min="0"
                step={curInfo.decimals === 0 ? '1' : '0.01'}
                value={savedStr}
                onChange={(e) => setSavedStr(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              {projectSavedToast ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Projet mis à jour</span>
                </>
              ) : (
                <span>Enregistrer le projet</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* 2. Sauvegarde & Restauration par code */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Sauvegarder & restaurer sur un autre appareil
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tes données restent sur ton téléphone. Génère un code à copier dans tes notes pour tout
            retrouver ailleurs sans compte ni mot de passe.
          </p>
        </div>

        {/* Export Code */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateCode}
              className="min-h-[44px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Générer mon code de sauvegarde</span>
            </button>

            {generatedCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Code copié !</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copier le code</span>
                  </>
                )}
              </button>
            )}
          </div>

          {generatedCode && (
            <textarea
              readOnly
              rows={3}
              value={generatedCode}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 break-all focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          )}
        </div>

        {/* Restore Code */}
        <form onSubmit={handleRestore} className="pt-4 border-t border-slate-100 space-y-3">
          <label htmlFor="restore-code" className="block text-sm font-medium text-slate-900">
            Restaurer depuis un code existant
          </label>
          <textarea
            id="restore-code"
            rows={3}
            value={restoreInput}
            onChange={(e) => setRestoreInput(e.target.value)}
            placeholder="Colle ici ton code commençant par BJ1-..."
            className="w-full p-3 rounded-xl bg-white border border-slate-300 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />

          {restoreError && <p className="text-xs font-medium text-rose-600">{restoreError}</p>}
          {restoreSuccess && (
            <p className="text-xs font-medium text-emerald-700">
              Données restaurées avec succès !
            </p>
          )}

          <button
            type="submit"
            disabled={!restoreInput.trim()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Restaurer mes données</span>
          </button>
        </form>

        {/* Reset options */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Besoin de repartir de zéro sans les données d’exemple ?
          </div>

          {!confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetToDemo}
                className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                Recharger la démo
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Effacer mes données</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToEmpty();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
              >
                Confirmer la remise à zéro
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
