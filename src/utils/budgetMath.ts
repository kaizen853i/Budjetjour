import { CURRENCY_MAP } from '../data/currencies';
import { getCurrentMonthKey, shiftMonthKey } from '../data/defaults';
import {
  BudgetState,
  CurrencyCode,
  ExpenseCategoryId,
  Transaction,
} from '../types/budget';

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTH_SHORT_FR = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Number(mStr) - 1;
  return `${MONTH_NAMES_FR[idx] ?? mStr} ${yStr}`;
}

export function formatMonthShort(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const idx = Number(mStr) - 1;
  return MONTH_SHORT_FR[idx] ?? mStr;
}

export function formatDateShortFr(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const day = Number(parts[2]);
  const mIdx = Number(parts[1]) - 1;
  return `${day} ${MONTH_SHORT_FR[mIdx]?.toLowerCase() ?? parts[1]}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export function getRemainingDaysInMonth(monthKey: string, now = new Date()): {
  daysRemaining: number;
  totalDays: number;
  relationToToday: 'past' | 'current' | 'future';
} {
  const currentKey = getCurrentMonthKey(now);
  const totalDays = getDaysInMonth(monthKey);

  if (monthKey < currentKey) {
    return { daysRemaining: 1, totalDays, relationToToday: 'past' };
  }
  if (monthKey > currentKey) {
    return { daysRemaining: totalDays, totalDays, relationToToday: 'future' };
  }
  const today = now.getDate();
  const daysRemaining = Math.max(1, totalDays - today + 1);
  return { daysRemaining, totalDays, relationToToday: 'current' };
}

export function roundForCurrency(amount: number, currency: CurrencyCode): number {
  const info = CURRENCY_MAP[currency];
  if (!info || info.decimals === 0) {
    return Math.round(amount);
  }
  const factor = Math.pow(10, info.decimals);
  return Math.round(amount * factor) / factor;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean }
): string {
  const info = CURRENCY_MAP[currency] ?? CURRENCY_MAP.XOF;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : options?.signed && amount > 0 ? '+' : '';

  if (options?.compact && abs >= 1_000_000) {
    const val = (abs / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
    return `${sign}${val} M ${info.symbol}`;
  }
  if (options?.compact && abs >= 10_000) {
    const val = (abs / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
    return `${sign}${val} k ${info.symbol}`;
  }

  const formattedNumber = abs.toLocaleString('fr-FR', {
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals,
  });

  // Put symbol before for $, £; after for FCFA, €, DH, etc.
  if (info.code === 'USD' || info.code === 'GBP' || info.code === 'NGN' || info.code === 'GHS' || info.code === 'JPY') {
    return `${sign}${info.symbol}${formattedNumber}`;
  }
  return `${sign}${formattedNumber} ${info.symbol}`;
}

export interface MonthlySummary {
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  monthBalance: number;
  usableEnvelope: number;
  remainingEnvelope: number;
  usedPercent: number;
  dailyAllowance: number;
  daysRemaining: number;
  totalDays: number;
  relationToToday: 'past' | 'current' | 'future';
  isOverBudget: boolean;
  isWarning80: boolean;
  expensesByCategory: Partial<Record<ExpenseCategoryId, number>>;
}

export function calculateMonthlySummary(
  state: BudgetState,
  monthKey: string,
  now = new Date()
): MonthlySummary {
  const monthTx = state.transactions.filter((t) => t.monthKey === monthKey);

  let totalIncome = 0;
  let totalExpenses = 0;
  const expensesByCategory: Partial<Record<ExpenseCategoryId, number>> = {};

  for (const tx of monthTx) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpenses += tx.amount;
      const cat = tx.category as ExpenseCategoryId;
      expensesByCategory[cat] = (expensesByCategory[cat] ?? 0) + tx.amount;
    }
  }

  const monthBalance = totalIncome - totalExpenses;
  const usableEnvelope = Math.max(0, state.monthlyBudget - state.monthlySavingsGoal);
  const remainingEnvelope = usableEnvelope - totalExpenses;

  const usedPercent =
    usableEnvelope > 0
      ? (totalExpenses / usableEnvelope) * 100
      : totalExpenses > 0
        ? 100
        : 0;

  const { daysRemaining, totalDays, relationToToday } = getRemainingDaysInMonth(monthKey, now);

  // For past months, show remaining divided by 1 (final leftover), or daily average if needed;
  // For current/future months, divide remainingEnvelope by daysRemaining.
  const dailyAllowance =
    relationToToday === 'past'
      ? remainingEnvelope
      : remainingEnvelope / daysRemaining;

  const isOverBudget = remainingEnvelope < 0 || (usableEnvelope === 0 && totalExpenses > 0);
  const isWarning80 = !isOverBudget && usedPercent >= 80;

  return {
    monthKey,
    totalIncome,
    totalExpenses,
    monthBalance,
    usableEnvelope,
    remainingEnvelope,
    usedPercent,
    dailyAllowance,
    daysRemaining,
    totalDays,
    relationToToday,
    isOverBudget,
    isWarning80,
    expensesByCategory,
  };
}

export interface DailyConsumption {
  todayDateStr: string;
  todayExpenses: number;
  dailyBudgetStartOfDay: number;
  todayUsedPercent: number;
  isDaily80Triggered: boolean;
  remainingForToday: number;
}

export function getTodayDateStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateDailyConsumption(
  state: BudgetState,
  now = new Date()
): DailyConsumption {
  const todayDateStr = getTodayDateStr(now);
  const currentMonthKey = getCurrentMonthKey(now);
  const summary = calculateMonthlySummary(state, currentMonthKey, now);

  const todayExpenses = state.transactions
    .filter((t) => t.type === 'expense' && t.date === todayDateStr)
    .reduce((sum, t) => sum + t.amount, 0);

  const spentBeforeToday = Math.max(0, summary.totalExpenses - todayExpenses);
  const remainingBeforeToday = summary.usableEnvelope - spentBeforeToday;
  const dailyBudgetStartOfDay = remainingBeforeToday / summary.daysRemaining;

  const todayUsedPercent =
    dailyBudgetStartOfDay > 0
      ? (todayExpenses / dailyBudgetStartOfDay) * 100
      : todayExpenses > 0
        ? 100
        : 0;

  const remainingForToday = dailyBudgetStartOfDay - todayExpenses;
  const isDaily80Triggered = todayExpenses > 0 && todayUsedPercent >= 80;

  return {
    todayDateStr,
    todayExpenses,
    dailyBudgetStartOfDay,
    todayUsedPercent,
    isDaily80Triggered,
    remainingForToday,
  };
}

/**
 * Automatically injects any active recurring expenses not yet applied to `monthKey`.
 */
export function applyRecurringToMonth(state: BudgetState, monthKey: string): BudgetState {
  const activeRecurring = state.recurringExpenses.filter((r) => r.active);
  if (activeRecurring.length === 0) return state;

  const alreadyApplied = new Set(state.appliedRecurringMonths[monthKey] ?? []);
  const toAdd = activeRecurring.filter((r) => !alreadyApplied.has(r.id));

  if (toAdd.length === 0) return state;

  const daysInMonth = getDaysInMonth(monthKey);
  const newTransactions: Transaction[] = toAdd.map((rec) => {
    const day = Math.min(Math.max(1, rec.dayOfMonth), daysInMonth);
    return {
      id: `tx-${rec.id}-${monthKey}-${Date.now().toString(36)}`,
      type: 'expense',
      amount: rec.amount,
      category: rec.category,
      label: rec.label,
      date: `${monthKey}-${String(day).padStart(2, '0')}`,
      monthKey,
      recurringId: rec.id,
    };
  });

  return {
    ...state,
    transactions: [...newTransactions, ...state.transactions],
    appliedRecurringMonths: {
      ...state.appliedRecurringMonths,
      [monthKey]: [...Array.from(alreadyApplied), ...toAdd.map((r) => r.id)],
    },
  };
}

export function convertStateCurrency(
  state: BudgetState,
  targetCurrency: CurrencyCode,
  rate: number | null
): BudgetState {
  if (rate === null || !Number.isFinite(rate) || rate <= 0) {
    return {
      ...state,
      currency: targetCurrency,
    };
  }

  const conv = (val: number) => roundForCurrency(val * rate, targetCurrency);

  const nextCategoryLimits: Partial<Record<ExpenseCategoryId, number>> = {};
  (Object.keys(state.categoryLimits) as ExpenseCategoryId[]).forEach((cat) => {
    const lim = state.categoryLimits[cat];
    if (typeof lim === 'number') {
      nextCategoryLimits[cat] = conv(lim);
    }
  });

  return {
    ...state,
    currency: targetCurrency,
    monthlyBudget: conv(state.monthlyBudget),
    monthlySavingsGoal: conv(state.monthlySavingsGoal),
    categoryLimits: nextCategoryLimits,
    transactions: state.transactions.map((t) => ({
      ...t,
      amount: conv(t.amount),
    })),
    recurringExpenses: state.recurringExpenses.map((r) => ({
      ...r,
      amount: conv(r.amount),
    })),
    project: {
      ...state.project,
      targetAmount: conv(state.project.targetAmount),
      savedAmount: conv(state.project.savedAmount),
      monthlyContributionOverride:
        typeof state.project.monthlyContributionOverride === 'number'
          ? conv(state.project.monthlyContributionOverride)
          : undefined,
    },
  };
}

export function getSixMonthSeries(state: BudgetState, endMonthKey: string) {
  const offsets = [-5, -4, -3, -2, -1, 0];
  return offsets.map((offset) => {
    const mk = shiftMonthKey(endMonthKey, offset);
    const monthTx = state.transactions.filter((t) => t.monthKey === mk);
    let income = 0;
    let expense = 0;
    for (const tx of monthTx) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return {
      monthKey: mk,
      shortLabel: formatMonthShort(mk),
      fullLabel: formatMonthLabel(mk),
      income,
      expense,
      balance: income - expense,
    };
  });
}

// UTF-8 safe base64 encode/decode for portable backup codes
const BACKUP_PREFIX = 'BJ1-';

export function encodeBackupCode(state: BudgetState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return BACKUP_PREFIX + btoa(binary);
}

export function decodeBackupCode(rawCode: string): BudgetState {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith(BACKUP_PREFIX)) {
    throw new Error('Code invalide : il doit commencer par "BJ1-".');
  }
  const b64 = trimmed.slice(BACKUP_PREFIX.length);
  let binary: string;
  try {
    binary = atob(b64);
  } catch {
    throw new Error('Le code est corrompu ou incomplet.');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json) as BudgetState;

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.transactions) ||
    typeof parsed.monthlyBudget !== 'number' ||
    !parsed.currency ||
    !CURRENCY_MAP[parsed.currency]
  ) {
    throw new Error('Les données contenues dans ce code ne sont pas valides.');
  }

  return parsed;
}
