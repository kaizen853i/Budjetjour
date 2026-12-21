import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Plus,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import { CurrencyModal } from './components/CurrencyModal';
import { DailyAllowanceHero } from './components/DailyAllowanceHero';
import { HistoryView } from './components/HistoryView';
import { LimitsAndRecurringView } from './components/LimitsAndRecurringView';
import { NotificationsModal } from './components/NotificationsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectAndBackupView } from './components/ProjectAndBackupView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { TransactionListCard } from './components/TransactionListCard';
import { TransactionModal } from './components/TransactionModal';
import { CURRENCY_MAP } from './data/currencies';
import {
  createEmptyState,
  createSeedState,
  DEFAULT_NOTIFICATION_SETTINGS,
  EXPENSE_CATEGORIES,
  getCurrentMonthKey,
  shiftMonthKey,
} from './data/defaults';
import {
  AppTab,
  BudgetState,
  CategoryId,
  CurrencyCode,
  ExpenseCategoryId,
  LongTermProject,
  NotificationLogItem,
  PushNotificationSettings,
  RecurringExpense,
  Transaction,
  TransactionType,
} from './types/budget';
import {
  applyRecurringToMonth,
  calculateDailyConsumption,
  calculateMonthlySummary,
  convertStateCurrency,
  formatMoney,
  formatMonthLabel,
  getTodayDateStr,
} from './utils/budgetMath';
import {
  BrowserPermissionState,
  getCurrentHHMM,
  getNotificationPermission,
  registerNotificationServiceWorker,
  requestPushPermission,
  sendBrowserPushNotification,
} from './utils/notifications';

const STORAGE_KEY = 'budgetjour_state_v1';

function loadInitialState(): BudgetState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BudgetState;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.transactions)) {
        return {
          ...parsed,
          notifications: parsed.notifications ?? { ...DEFAULT_NOTIFICATION_SETTINGS },
        };
      }
    }
  } catch {
    // Fallback to seed state if storage is unreadable
  }
  return createSeedState();
}

export default function App() {
  const [state, setState] = useState<BudgetState>(() => loadInitialState());
  const [activeMonthKey, setActiveMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [activeTab, setActiveTab] = useState<AppTab>('today');

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialType, setTxInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);

  // Push Notification permission & active toast banner
  const [permission, setPermission] = useState<BrowserPermissionState>(() =>
    getNotificationPermission()
  );
  const [activeToast, setActiveToast] = useState<{
    title: string;
    body: string;
    kind: 'morning' | 'daily_80';
  } | null>(null);

  const notificationSettings: PushNotificationSettings =
    state.notifications ?? DEFAULT_NOTIFICATION_SETTINGS;

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Register Service Worker on mount if notifications are enabled
  useEffect(() => {
    if (notificationSettings.enabled) {
      void registerNotificationServiceWorker();
    }
  }, [notificationSettings.enabled]);

  // Automatically apply active recurring expenses when viewing a new month
  useEffect(() => {
    setState((prev) => applyRecurringToMonth(prev, activeMonthKey));
  }, [activeMonthKey]);

  const summary = useMemo(
    () => calculateMonthlySummary(state, activeMonthKey),
    [state, activeMonthKey]
  );

  const currentMonthSummary = useMemo(
    () => calculateMonthlySummary(state, getCurrentMonthKey()),
    [state]
  );

  const dailyConsumption = useMemo(
    () => calculateDailyConsumption(state),
    [state]
  );

  const monthTransactions = useMemo(
    () => state.transactions.filter((t) => t.monthKey === activeMonthKey),
    [state.transactions, activeMonthKey]
  );

  const dispatchNotification = useCallback(
    (kind: 'morning' | 'daily_80', title: string, body: string, markDate?: string) => {
      void sendBrowserPushNotification(title, body, `budgetjour-${kind}`);
      setActiveToast({ title, body, kind });

      const logItem: NotificationLogItem = {
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        kind,
        title,
        body,
        sentAt: new Date().toISOString(),
        read: false,
      };

      setState((prev) => {
        const curNotif = prev.notifications ?? { ...DEFAULT_NOTIFICATION_SETTINGS };
        return {
          ...prev,
          notifications: {
            ...curNotif,
            lastMorningSentDate:
              kind === 'morning' && markDate ? markDate : curNotif.lastMorningSentDate,
            lastDaily80SentDate:
              kind === 'daily_80' && markDate ? markDate : curNotif.lastDaily80SentDate,
            history: [logItem, ...curNotif.history].slice(0, 15),
          },
        };
      });
    },
    []
  );

  // Auto-dismiss toast after 6s
  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => setActiveToast(null), 6000);
    return () => clearTimeout(timer);
  }, [activeToast]);

  // Automated Push Scheduler: Morning Allowance + 80% Daily Budget Threshold
  const checkAndTriggerScheduledAlerts = useCallback(() => {
    if (!notificationSettings.enabled) return;

    const now = new Date();
    const todayStr = getTodayDateStr(now);
    const currentHHMM = getCurrentHHMM(now);

    // 1. Morning daily allowance alert
    if (
      notificationSettings.lastMorningSentDate !== todayStr &&
      currentHHMM >= notificationSettings.morningTime
    ) {
      const title = 'BudgetJour · Ton budget du matin';
      const body = `Tu peux dépenser ${formatMoney(
        currentMonthSummary.dailyAllowance,
        state.currency
      )} aujourd’hui sans casser ton mois (${currentMonthSummary.daysRemaining} jours restants).`;
      dispatchNotification('morning', title, body, todayStr);
    }

    // 2. 80% daily budget alert
    if (
      notificationSettings.dailyThresholdAlertEnabled &&
      dailyConsumption.isDaily80Triggered &&
      notificationSettings.lastDaily80SentDate !== todayStr
    ) {
      const pct = Math.round(dailyConsumption.todayUsedPercent);
      const title = `Alerte budget du jour · ${pct} % utilisé`;
      const body = `Tu as déjà dépensé ${formatMoney(
        dailyConsumption.todayExpenses,
        state.currency
      )} aujourd’hui sur ton budget journalier de ${formatMoney(
        Math.max(0, dailyConsumption.dailyBudgetStartOfDay),
        state.currency
      )}.`;
      dispatchNotification('daily_80', title, body, todayStr);
    }
  }, [
    notificationSettings.enabled,
    notificationSettings.morningTime,
    notificationSettings.lastMorningSentDate,
    notificationSettings.dailyThresholdAlertEnabled,
    notificationSettings.lastDaily80SentDate,
    currentMonthSummary.dailyAllowance,
    currentMonthSummary.daysRemaining,
    dailyConsumption.isDaily80Triggered,
    dailyConsumption.todayUsedPercent,
    dailyConsumption.todayExpenses,
    dailyConsumption.dailyBudgetStartOfDay,
    state.currency,
    dispatchNotification,
  ]);

  useEffect(() => {
    checkAndTriggerScheduledAlerts();
    const interval = setInterval(checkAndTriggerScheduledAlerts, 30_000);
    return () => clearInterval(interval);
  }, [checkAndTriggerScheduledAlerts]);

  const monthLabel = formatMonthLabel(activeMonthKey);
  const currencyInfo = CURRENCY_MAP[state.currency];
  const unreadNotifCount = notificationSettings.history.filter((h) => !h.read).length;

  const openAddModal = (type: TransactionType) => {
    setEditingTx(null);
    setTxInitialType(type);
    setTxModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setTxInitialType(tx.type);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = (payload: {
    id?: string;
    type: TransactionType;
    amount: number;
    category: CategoryId;
    label: string;
    date: string;
    makeRecurring: boolean;
  }) => {
    const mk = payload.date.slice(0, 7);

    setState((prev) => {
      if (payload.id) {
        return {
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === payload.id
              ? {
                  ...t,
                  type: payload.type,
                  amount: payload.amount,
                  category: payload.category,
                  label: payload.label,
                  date: payload.date,
                  monthKey: mk,
                }
              : t
          ),
        };
      }

      const txId = `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      let nextRecurring = prev.recurringExpenses;
      let nextApplied = prev.appliedRecurringMonths;
      let recurringId: string | undefined;

      if (payload.makeRecurring && payload.type === 'expense') {
        const day = Math.min(28, Math.max(1, Number(payload.date.slice(8, 10)) || 1));
        recurringId = `rec-${Date.now().toString(36)}`;
        const newRec: RecurringExpense = {
          id: recurringId,
          label: payload.label,
          amount: payload.amount,
          category: payload.category as ExpenseCategoryId,
          dayOfMonth: day,
          active: true,
        };
        nextRecurring = [newRec, ...prev.recurringExpenses];
        nextApplied = {
          ...prev.appliedRecurringMonths,
          [mk]: [...(prev.appliedRecurringMonths[mk] ?? []), recurringId],
        };
      }

      const newTx: Transaction = {
        id: txId,
        type: payload.type,
        amount: payload.amount,
        category: payload.category,
        label: payload.label,
        date: payload.date,
        monthKey: mk,
        recurringId,
      };

      return {
        ...prev,
        transactions: [newTx, ...prev.transactions],
        recurringExpenses: nextRecurring,
        appliedRecurringMonths: nextApplied,
      };
    });

    if (mk !== activeMonthKey) {
      setActiveMonthKey(mk);
    }
  };

  const handleSaveScannedExpense = (payload: {
    amount: number;
    category: CategoryId;
    label: string;
    date: string;
    makeRecurring: boolean;
  }) => {
    handleSaveTransaction({
      type: 'expense',
      amount: payload.amount,
      category: payload.category,
      label: payload.label,
      date: payload.date,
      makeRecurring: payload.makeRecurring,
    });
  };

  const handleDeleteTransaction = (id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const handleUpdateGlobalLimits = (monthlyBudget: number, monthlySavingsGoal: number) => {
    setState((prev) => ({
      ...prev,
      monthlyBudget,
      monthlySavingsGoal,
    }));
  };

  const handleUpdateCategoryLimit = (category: ExpenseCategoryId, limit: number | undefined) => {
    setState((prev) => {
      const next = { ...prev.categoryLimits };
      if (limit === undefined) {
        delete next[category];
      } else {
        next[category] = limit;
      }
      return {
        ...prev,
        categoryLimits: next,
      };
    });
  };

  const handleAddRecurring = (payload: {
    label: string;
    amount: number;
    category: ExpenseCategoryId;
    dayOfMonth: number;
  }) => {
    const newRec: RecurringExpense = {
      id: `rec-${Date.now().toString(36)}`,
      label: payload.label,
      amount: payload.amount,
      category: payload.category,
      dayOfMonth: payload.dayOfMonth,
      active: true,
    };

    setState((prev) => {
      const withRule = {
        ...prev,
        recurringExpenses: [newRec, ...prev.recurringExpenses],
      };
      return applyRecurringToMonth(withRule, activeMonthKey);
    });
  };

  const handleToggleRecurring = (id: string) => {
    setState((prev) => ({
      ...prev,
      recurringExpenses: prev.recurringExpenses.map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      ),
    }));
  };

  const handleDeleteRecurring = (id: string) => {
    setState((prev) => ({
      ...prev,
      recurringExpenses: prev.recurringExpenses.filter((r) => r.id !== id),
    }));
  };

  const handleConfirmCurrency = (nextCurrency: CurrencyCode, conversionRate: number | null) => {
    setState((prev) => convertStateCurrency(prev, nextCurrency, conversionRate));
  };

  const handleUpdateProject = (project: LongTermProject) => {
    setState((prev) => ({ ...prev, project }));
  };

  const handleRestoreState = (restored: BudgetState) => {
    setState({
      ...restored,
      notifications: restored.notifications ?? { ...DEFAULT_NOTIFICATION_SETTINGS },
    });
    setActiveMonthKey(getCurrentMonthKey());
  };

  // Notification handlers
  const handleEnablePush = async () => {
    const perm = await requestPushPermission();
    setPermission(perm);
    setState((prev) => ({
      ...prev,
      notifications: {
        ...(prev.notifications ?? DEFAULT_NOTIFICATION_SETTINGS),
        enabled: true,
      },
    }));
  };

  const handleDisablePush = () => {
    setState((prev) => ({
      ...prev,
      notifications: {
        ...(prev.notifications ?? DEFAULT_NOTIFICATION_SETTINGS),
        enabled: false,
      },
    }));
  };

  const handleUpdateMorningTime = (time: string) => {
    setState((prev) => ({
      ...prev,
      notifications: {
        ...(prev.notifications ?? DEFAULT_NOTIFICATION_SETTINGS),
        morningTime: time || '08:00',
      },
    }));
  };

  const handleToggleDaily80 = () => {
    setState((prev) => {
      const cur = prev.notifications ?? DEFAULT_NOTIFICATION_SETTINGS;
      return {
        ...prev,
        notifications: {
          ...cur,
          dailyThresholdAlertEnabled: !cur.dailyThresholdAlertEnabled,
        },
      };
    });
  };

  const handleTestMorning = () => {
    const title = 'BudgetJour · Ton budget du matin';
    const body = `Tu peux dépenser ${formatMoney(
      currentMonthSummary.dailyAllowance,
      state.currency
    )} aujourd’hui sans casser ton mois (${currentMonthSummary.daysRemaining} jours restants).`;
    dispatchNotification('morning', title, body);
  };

  const handleTestDaily80 = () => {
    const pct = Math.max(80, Math.round(dailyConsumption.todayUsedPercent));
    const title = `Alerte budget du jour · ${pct} % utilisé`;
    const body = `Tu as atteint ${pct} % de ton budget journalier (${formatMoney(
      Math.max(0, dailyConsumption.dailyBudgetStartOfDay),
      state.currency
    )}). Ralentis jusqu’à demain.`;
    dispatchNotification('daily_80', title, body);
  };

  const handleMarkAllRead = () => {
    setState((prev) => {
      const cur = prev.notifications ?? DEFAULT_NOTIFICATION_SETTINGS;
      return {
        ...prev,
        notifications: {
          ...cur,
          history: cur.history.map((h) => ({ ...h, read: true })),
        },
      };
    });
  };

  // Top 4 categories with limits or spending for the Today side-column overview
  const topCategoriesOverview = useMemo(() => {
    return EXPENSE_CATEGORIES.map((c) => {
      const id = c.id as ExpenseCategoryId;
      const spent = summary.expensesByCategory[id] ?? 0;
      const limit = state.categoryLimits[id];
      return { id, label: c.label, spent, limit };
    })
      .filter((item) => item.spent > 0 || (typeof item.limit === 'number' && item.limit > 0))
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 4);
  }, [summary.expensesByCategory, state.categoryLimits]);

  const projectProgress =
    state.project.targetAmount > 0
      ? Math.min(100, (state.project.savedAmount / state.project.targetAmount) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 pb-24 lg:pb-12">
      {/* Desktop Top Bar (3-zone contract) + Compact Mobile Header */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            BudgetJour
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'today', label: 'Aujourd’hui' },
                { id: 'limits', label: 'Limites & Récurrent' },
                { id: 'history', label: 'Historique 6 mois' },
                { id: 'project', label: 'Projet & Sauvegarde' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-slate-950 border-slate-950 font-semibold'
                      : 'text-slate-500 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAddModal('expense')}
              className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {/* Active Push Notification Toast */}
      {activeToast && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3">
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 shadow-xs ${
              activeToast.kind === 'daily_80'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="text-xs sm:text-sm">
                <div className="font-semibold">{activeToast.title}</div>
                <div className="opacity-90 mt-0.5">{activeToast.body}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label="Fermer l’alerte"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Sub-Toolbar: Month Navigation + Notifications + 16-Currency Selector */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center bg-white border border-slate-200/90 rounded-xl p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => setActiveMonthKey((m) => shiftMonthKey(m, -1))}
            aria-label="Mois précédent"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveMonthKey(getCurrentMonthKey())}
            title="Revenir au mois actuel"
            className="px-2.5 sm:px-3 min-h-[40px] text-sm font-semibold text-slate-900 whitespace-nowrap hover:bg-slate-50 rounded-lg transition-colors"
          >
            {monthLabel}
          </button>
          <button
            type="button"
            onClick={() => setActiveMonthKey((m) => shiftMonthKey(m, 1))}
            aria-label="Mois suivant"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setNotificationsModalOpen(true)}
            aria-label="Notifications push"
            className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-sm font-medium text-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Bell
              className={`w-4 h-4 ${
                notificationSettings.enabled ? 'text-emerald-700' : 'text-slate-500'
              }`}
            />
            <span className="hidden sm:inline">Alertes</span>
            {unreadNotifCount > 0 && (
              <span className="text-xs font-semibold text-amber-700 tabular-nums">
                ({unreadNotifCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCurrencyModalOpen(true)}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-sm font-medium text-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <span className="font-semibold">{currencyInfo.code}</span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-600">{currencyInfo.symbol}</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 space-y-6">
        {activeTab === 'today' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <DailyAllowanceHero
                summary={summary}
                dailyConsumption={dailyConsumption}
                monthlyBudget={state.monthlyBudget}
                monthlySavingsGoal={state.monthlySavingsGoal}
                currency={state.currency}
                onAddTransaction={openAddModal}
                onScanReceipt={() => setScannerModalOpen(true)}
                onEditLimits={() => setActiveTab('limits')}
              />

              <TransactionListCard
                transactions={monthTransactions}
                currency={state.currency}
                monthLabel={monthLabel}
                onAdd={openAddModal}
                onEdit={openEditModal}
                onDelete={handleDeleteTransaction}
              />
            </div>

            {/* Right column on desktop / Secondary summary cards below on mobile */}
            <aside className="lg:col-span-4 space-y-6">
              {/* Category Limits Quick Glance */}
              <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Limites du mois
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('limits')}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                  >
                    Tout configurer
                  </button>
                </div>

                {topCategoriesOverview.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Aucune limite définie pour l’instant. Fixe des plafonds par catégorie dans
                    l’onglet Limites.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {topCategoriesOverview.map((item) => {
                      const hasLimit = typeof item.limit === 'number' && item.limit > 0;
                      const ratio = hasLimit ? (item.spent / item.limit!) * 100 : 0;
                      const exceeded = hasLimit && item.spent > item.limit!;
                      const warning = hasLimit && !exceeded && ratio >= 80;
                      return (
                        <div key={item.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800">{item.label}</span>
                            <span
                              className={`tabular-nums font-medium ${
                                exceeded ? 'text-rose-600 font-semibold' : 'text-slate-600'
                              }`}
                            >
                              {formatMoney(item.spent, state.currency)}
                              {hasLimit ? ` / ${formatMoney(item.limit!, state.currency)}` : ''}
                            </span>
                          </div>
                          {hasLimit && (
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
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
                          {exceeded && (
                            <div className="text-[11px] font-medium text-rose-600">
                              Limite dépassée
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Long-term Project Snapshot */}
              <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Mon projet
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('project')}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                  >
                    Gérer & sauvegarder
                  </button>
                </div>

                <div className="text-sm font-semibold text-slate-900">{state.project.name}</div>
                <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${projectProgress}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>{formatMoney(state.project.savedAmount, state.currency)}</span>
                  <span>Objectif : {formatMoney(state.project.targetAmount, state.currency)}</span>
                </div>
              </section>
            </aside>
          </div>
        )}

        {activeTab === 'limits' && (
          <LimitsAndRecurringView
            currency={state.currency}
            monthlyBudget={state.monthlyBudget}
            monthlySavingsGoal={state.monthlySavingsGoal}
            categoryLimits={state.categoryLimits}
            recurringExpenses={state.recurringExpenses}
            summary={summary}
            monthLabel={monthLabel}
            onUpdateGlobalLimits={handleUpdateGlobalLimits}
            onUpdateCategoryLimit={handleUpdateCategoryLimit}
            onAddRecurring={handleAddRecurring}
            onToggleRecurring={handleToggleRecurring}
            onDeleteRecurring={handleDeleteRecurring}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            state={state}
            activeMonthKey={activeMonthKey}
            monthLabel={monthLabel}
            currency={state.currency}
            monthTransactions={monthTransactions}
            onSelectMonth={(mk) => setActiveMonthKey(mk)}
            onAddTransaction={openAddModal}
            onEditTransaction={openEditModal}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}

        {activeTab === 'project' && (
          <ProjectAndBackupView
            state={state}
            currency={state.currency}
            monthlySavingsGoal={state.monthlySavingsGoal}
            onUpdateProject={handleUpdateProject}
            onRestoreState={handleRestoreState}
            onResetToEmpty={() => {
              setState(createEmptyState(state.currency));
              setActiveMonthKey(getCurrentMonthKey());
            }}
            onResetToDemo={() => {
              setState(createSeedState());
              setActiveMonthKey(getCurrentMonthKey());
            }}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Navigation, <= 15% viewport height) */}
      <nav
        aria-label="Navigation principale"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {(
            [
              { id: 'today', label: 'Aujourd’hui', Icon: Home },
              { id: 'limits', label: 'Limites', Icon: SlidersHorizontal },
              { id: 'history', label: '6 mois', Icon: BarChart3 },
              { id: 'project', label: 'Projet', Icon: Target },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-slate-950 font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[11px] leading-none tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        isOpen={txModalOpen}
        initialType={txInitialType}
        editingTransaction={editingTx}
        activeMonthKey={activeMonthKey}
        currency={state.currency}
        onClose={() => setTxModalOpen(false)}
        onOpenScanner={() => {
          setTxModalOpen(false);
          setScannerModalOpen(true);
        }}
        onSave={handleSaveTransaction}
      />

      <ReceiptScannerModal
        isOpen={scannerModalOpen}
        currency={state.currency}
        onClose={() => setScannerModalOpen(false)}
        onSaveScannedExpense={handleSaveScannedExpense}
      />

      <NotificationsModal
        isOpen={notificationsModalOpen}
        settings={notificationSettings}
        permission={permission}
        currency={state.currency}
        dailyAllowance={currentMonthSummary.dailyAllowance}
        dailyConsumption={dailyConsumption}
        onClose={() => setNotificationsModalOpen(false)}
        onEnablePush={handleEnablePush}
        onDisablePush={handleDisablePush}
        onUpdateMorningTime={handleUpdateMorningTime}
        onToggleDaily80={handleToggleDaily80}
        onTestMorning={handleTestMorning}
        onTestDaily80={handleTestDaily80}
        onMarkAllRead={handleMarkAllRead}
      />

      <CurrencyModal
        isOpen={currencyModalOpen}
        currentCurrency={state.currency}
        sampleBudget={state.monthlyBudget}
        onClose={() => setCurrencyModalOpen(false)}
        onConfirm={handleConfirmCurrency}
      />
    </div>
  );
}
