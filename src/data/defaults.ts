import {
  BudgetState,
  CategoryId,
  CategoryMeta,
  ExpenseCategoryId,
  RecurringExpense,
  Transaction,
} from '../types/budget';

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'alimentation', label: 'Alimentation', type: 'expense', color: '#059669' },
  { id: 'logement', label: 'Logement', type: 'expense', color: '#0284C7' },
  { id: 'transport', label: 'Transport', type: 'expense', color: '#D97706' },
  { id: 'factures', label: 'Factures & Abo', type: 'expense', color: '#4F46E5' },
  { id: 'sante', label: 'Santé', type: 'expense', color: '#DC2626' },
  { id: 'loisirs', label: 'Loisirs & Sorties', type: 'expense', color: '#9333EA' },
  { id: 'shopping', label: 'Shopping', type: 'expense', color: '#DB2777' },
  { id: 'education', label: 'Éducation', type: 'expense', color: '#0D9488' },
  { id: 'autres_depenses', label: 'Autres', type: 'expense', color: '#64748B' },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { id: 'salaire', label: 'Salaire', type: 'income', color: '#059669' },
  { id: 'freelance', label: 'Freelance & Missions', type: 'income', color: '#0284C7' },
  { id: 'commerce', label: 'Ventes & Commerce', type: 'income', color: '#0D9488' },
  { id: 'remboursement', label: 'Remboursement', type: 'income', color: '#4F46E5' },
  { id: 'cadeau', label: 'Prime & Cadeau', type: 'income', color: '#D97706' },
  { id: 'autres_revenus', label: 'Autres revenus', type: 'income', color: '#64748B' },
];

export const ALL_CATEGORIES: CategoryMeta[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = ALL_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export function getCurrentMonthKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function makeDate(monthKey: string, day: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const maxDays = new Date(Number(yStr), Number(mStr), 0).getDate();
  const clamped = Math.min(Math.max(1, day), maxDays);
  return `${monthKey}-${String(clamped).padStart(2, '0')}`;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NonNullable<BudgetState['notifications']> = {
  enabled: false,
  morningTime: '08:00',
  dailyThresholdAlertEnabled: true,
  lastMorningSentDate: null,
  lastDaily80SentDate: null,
  history: [],
};

export function createSeedState(now = new Date()): BudgetState {
  const currentMonth = getCurrentMonthKey(now);
  const todayDay = now.getDate();

  const recurringExpenses: RecurringExpense[] = [
    {
      id: 'rec-loyer',
      label: 'Loyer appartement',
      amount: 110000,
      category: 'logement',
      dayOfMonth: 2,
      active: true,
    },
    {
      id: 'rec-internet',
      label: 'Fibre & forfait mobile',
      amount: 18500,
      category: 'factures',
      dayOfMonth: 5,
      active: true,
    },
    {
      id: 'rec-transport',
      label: 'Abonnement transport',
      amount: 15000,
      category: 'transport',
      dayOfMonth: 3,
      active: true,
    },
  ];

  const transactions: Transaction[] = [];
  const appliedRecurringMonths: Record<string, string[]> = {};

  // Build 6 months of realistic history ending on the current month
  const historyOffsets = [-5, -4, -3, -2, -1, 0];

  historyOffsets.forEach((offset) => {
    const mk = shiftMonthKey(currentMonth, offset);
    appliedRecurringMonths[mk] = recurringExpenses.map((r) => r.id);

    // Income
    transactions.push({
      id: `tx-sal-${mk}`,
      type: 'income',
      amount: 340000,
      category: 'salaire',
      label: 'Salaire mensuel',
      date: makeDate(mk, 1),
      monthKey: mk,
    });

    if (offset % 2 === 0) {
      transactions.push({
        id: `tx-free-${mk}`,
        type: 'income',
        amount: offset === 0 ? 45000 : 55000,
        category: 'freelance',
        label: 'Mission design',
        date: makeDate(mk, Math.min(todayDay, 6)),
        monthKey: mk,
      });
    }

    // Recurring expenses for that month
    recurringExpenses.forEach((rec) => {
      transactions.push({
        id: `tx-${rec.id}-${mk}`,
        type: 'expense',
        amount: rec.amount,
        category: rec.category,
        label: rec.label,
        date: makeDate(mk, rec.dayOfMonth),
        monthKey: mk,
        recurringId: rec.id,
      });
    });

    if (offset < 0) {
      // Past months full activity
      const foodVariance = [48000, 52000, 44500, 61000, 49000][Math.abs(offset) - 1] ?? 50000;
      transactions.push(
        {
          id: `tx-food1-${mk}`,
          type: 'expense',
          amount: Math.round(foodVariance * 0.55),
          category: 'alimentation',
          label: 'Courses marché & supermarché',
          date: makeDate(mk, 9),
          monthKey: mk,
        },
        {
          id: `tx-food2-${mk}`,
          type: 'expense',
          amount: Math.round(foodVariance * 0.45),
          category: 'alimentation',
          label: 'Repas & boulangerie',
          date: makeDate(mk, 21),
          monthKey: mk,
        },
        {
          id: `tx-elec-${mk}`,
          type: 'expense',
          amount: 16500,
          category: 'factures',
          label: 'Électricité & eau',
          date: makeDate(mk, 14),
          monthKey: mk,
        },
        {
          id: `tx-lois-${mk}`,
          type: 'expense',
          amount: offset === -2 ? 36000 : 22000,
          category: 'loisirs',
          label: 'Sorties week-end',
          date: makeDate(mk, 18),
          monthKey: mk,
        },
        {
          id: `tx-shop-${mk}`,
          type: 'expense',
          amount: offset === -1 ? 28000 : 14000,
          category: 'shopping',
          label: 'Vêtements & divers',
          date: makeDate(mk, 24),
          monthKey: mk,
        }
      );
    } else {
      // Current month activity up to today
      transactions.push(
        {
          id: `tx-cur-food1-${mk}`,
          type: 'expense',
          amount: 18500,
          category: 'alimentation',
          label: 'Courses de la semaine',
          date: makeDate(mk, Math.max(1, Math.min(todayDay, 4))),
          monthKey: mk,
        },
        {
          id: `tx-cur-food2-${mk}`,
          type: 'expense',
          amount: 2500,
          category: 'alimentation',
          label: 'Déjeuner & café',
          date: makeDate(mk, todayDay),
          monthKey: mk,
        },
        {
          id: `tx-cur-sante-${mk}`,
          type: 'expense',
          amount: 9500,
          category: 'sante',
          label: 'Pharmacie',
          date: makeDate(mk, Math.max(1, Math.min(todayDay, 5))),
          monthKey: mk,
        }
      );
    }
  });

  const categoryLimits: Partial<Record<ExpenseCategoryId, number>> = {
    alimentation: 65000,
    logement: 115000,
    transport: 25000,
    factures: 40000,
    loisirs: 30000,
    sante: 20000,
    shopping: 25000,
  };

  return {
    version: 1,
    currency: 'XOF',
    monthlyBudget: 320000,
    monthlySavingsGoal: 60000,
    categoryLimits,
    transactions,
    recurringExpenses,
    appliedRecurringMonths,
    project: {
      id: 'proj-moto',
      name: 'Acheter une moto Yamaha',
      targetAmount: 950000,
      savedAmount: 350000,
    },
    notifications: { ...DEFAULT_NOTIFICATION_SETTINGS },
  };
}

export function createEmptyState(currency: BudgetState['currency'] = 'XOF'): BudgetState {
  return {
    version: 1,
    currency,
    monthlyBudget: currency === 'EUR' || currency === 'USD' ? 1500 : 250000,
    monthlySavingsGoal: currency === 'EUR' || currency === 'USD' ? 250 : 40000,
    categoryLimits: {},
    transactions: [],
    recurringExpenses: [],
    appliedRecurringMonths: {},
    project: {
      id: 'proj-1',
      name: 'Mon projet',
      targetAmount: currency === 'EUR' || currency === 'USD' ? 2000 : 500000,
      savedAmount: 0,
    },
    notifications: { ...DEFAULT_NOTIFICATION_SETTINGS },
  };
}
