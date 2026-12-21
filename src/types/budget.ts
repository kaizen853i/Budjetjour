export type CurrencyCode =
  | 'XOF'
  | 'XAF'
  | 'EUR'
  | 'USD'
  | 'NGN'
  | 'MAD'
  | 'DZD'
  | 'TND'
  | 'CAD'
  | 'GBP'
  | 'CHF'
  | 'GHS'
  | 'GNF'
  | 'MGA'
  | 'CDF'
  | 'JPY';

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
  /** Approximate value of 1 EUR in this currency, used only as an optional suggestion in the conversion dialog */
  approxPerEur: number;
}

export type TransactionType = 'expense' | 'income';

export type ExpenseCategoryId =
  | 'alimentation'
  | 'logement'
  | 'transport'
  | 'sante'
  | 'factures'
  | 'loisirs'
  | 'shopping'
  | 'education'
  | 'autres_depenses';

export type IncomeCategoryId =
  | 'salaire'
  | 'freelance'
  | 'commerce'
  | 'remboursement'
  | 'cadeau'
  | 'autres_revenus';

export type CategoryId = ExpenseCategoryId | IncomeCategoryId;

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  type: TransactionType;
  color: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: CategoryId;
  label: string;
  /** YYYY-MM-DD */
  date: string;
  /** YYYY-MM */
  monthKey: string;
  recurringId?: string;
}

export interface RecurringExpense {
  id: string;
  label: string;
  amount: number;
  category: ExpenseCategoryId;
  dayOfMonth: number;
  active: boolean;
}

export interface LongTermProject {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  monthlyContributionOverride?: number;
}

export interface NotificationLogItem {
  id: string;
  kind: 'morning' | 'daily_80';
  title: string;
  body: string;
  sentAt: string;
  read: boolean;
}

export interface PushNotificationSettings {
  enabled: boolean;
  morningTime: string;
  dailyThresholdAlertEnabled: boolean;
  lastMorningSentDate: string | null;
  lastDaily80SentDate: string | null;
  history: NotificationLogItem[];
}

export interface BudgetState {
  version: number;
  currency: CurrencyCode;
  monthlyBudget: number;
  monthlySavingsGoal: number;
  categoryLimits: Partial<Record<ExpenseCategoryId, number>>;
  transactions: Transaction[];
  recurringExpenses: RecurringExpense[];
  /** Tracks which recurringId has already been auto-applied to a given YYYY-MM monthKey */
  appliedRecurringMonths: Record<string, string[]>;
  project: LongTermProject;
  notifications?: PushNotificationSettings;
}

export type AppTab = 'today' | 'limits' | 'history' | 'project';
