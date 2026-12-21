import { Bell, BellOff, CheckCheck, Clock, Send, ShieldAlert, X } from 'lucide-react';
import { CurrencyCode, PushNotificationSettings } from '../types/budget';
import { DailyConsumption, formatMoney } from '../utils/budgetMath';
import { BrowserPermissionState } from '../utils/notifications';

interface NotificationsModalProps {
  isOpen: boolean;
  settings: PushNotificationSettings;
  permission: BrowserPermissionState;
  currency: CurrencyCode;
  dailyAllowance: number;
  dailyConsumption: DailyConsumption;
  onClose: () => void;
  onEnablePush: () => Promise<void>;
  onDisablePush: () => void;
  onUpdateMorningTime: (time: string) => void;
  onToggleDaily80: () => void;
  onTestMorning: () => void;
  onTestDaily80: () => void;
  onMarkAllRead: () => void;
}

export function NotificationsModal({
  isOpen,
  settings,
  permission,
  currency,
  dailyAllowance,
  dailyConsumption,
  onClose,
  onEnablePush,
  onDisablePush,
  onUpdateMorningTime,
  onToggleDaily80,
  onTestMorning,
  onTestDaily80,
  onMarkAllRead,
}: NotificationsModalProps) {
  if (!isOpen) return null;

  const todayPct = Math.round(dailyConsumption.todayUsedPercent);
  const unreadCount = settings.history.filter((h) => !h.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications push et alertes"
    >
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Notifications push & alertes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rappel du matin et alerte dès 80 % du budget journalier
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

        <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {/* Today's Daily Budget Progress */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Consommation d’aujourd’hui ({todayPct} %)
              </span>
              <span className="tabular-nums font-semibold text-slate-900">
                {formatMoney(dailyConsumption.todayExpenses, currency)} /{' '}
                {formatMoney(Math.max(0, dailyConsumption.dailyBudgetStartOfDay), currency)}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  todayPct >= 100
                    ? 'bg-rose-600'
                    : todayPct >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, dailyConsumption.todayUsedPercent))}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {dailyConsumption.isDaily80Triggered
                ? `Seuil de 80 % atteint aujourd’hui (${formatMoney(Math.max(0, dailyConsumption.remainingForToday), currency)} restants pour la journée).`
                : `Il te reste ${formatMoney(Math.max(0, dailyConsumption.remainingForToday), currency)} avant d’atteindre ton budget du jour.`}
            </p>
          </div>

          {/* Push Permission Activation */}
          <div className="p-4 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    settings.enabled
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {settings.enabled ? (
                    <Bell className="w-5 h-5" />
                  ) : (
                    <BellOff className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Alertes push navigateur
                  </div>
                  <div className="text-xs text-slate-500">
                    {permission === 'unsupported'
                      ? 'Alertes intégrées actives (notifications OS non supportées ici)'
                      : permission === 'denied'
                        ? 'Autorisation refusée dans le navigateur · alertes affichées dans l’app'
                        : settings.enabled
                          ? 'Activées · prêtes à envoyer sur cet appareil'
                          : 'Désactivées · active-les pour recevoir les alertes'}
                  </div>
                </div>
              </div>

              {settings.enabled ? (
                <button
                  type="button"
                  onClick={onDisablePush}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Désactiver
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onEnablePush}
                  className="min-h-[40px] px-3.5 rounded-xl bg-slate-950 text-white text-xs font-medium hover:bg-slate-800 whitespace-nowrap"
                >
                  Activer
                </button>
              )}
            </div>

            {permission === 'denied' && (
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg p-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Les notifications système sont bloquées par le navigateur. Débloque-les dans les
                  paramètres du site, ou consulte les alertes directement ici.
                </span>
              </div>
            )}
          </div>

          {/* Rules Configuration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/80">
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">
                    Alerte quotidienne du matin
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Envoie : « {formatMoney(dailyAllowance, currency)} disponibles aujourd’hui »
                  </div>
                </div>
              </div>
              <input
                type="time"
                aria-label="Heure de la notification du matin"
                value={settings.morningTime}
                onChange={(e) => onUpdateMorningTime(e.target.value)}
                className="h-10 px-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/80 cursor-pointer">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">
                  Alerte à 80 % du budget journalier
                </div>
                <div className="text-xs text-slate-500">
                  Notification immédiate dès que tes dépenses du jour atteignent 80 %
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.dailyThresholdAlertEnabled}
                onChange={onToggleDaily80}
                className="w-5 h-5 rounded border-slate-300 text-slate-950 focus:ring-slate-950 shrink-0"
              />
            </label>
          </div>

          {/* Instant Test Triggers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onTestMorning}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-emerald-700" />
              <span>Tester l’alerte du matin</span>
            </button>
            <button
              type="button"
              onClick={onTestDaily80}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-amber-600" />
              <span>Tester l’alerte 80 % du jour</span>
            </button>
          </div>

          {/* Notification Log */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Journal des alertes ({settings.history.length})
              </h3>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tout marquer lu</span>
                </button>
              )}
            </div>

            {settings.history.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Aucune notification envoyée pour le moment. Utilise les boutons de test ci-dessus ou
                active les alertes.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {settings.history.map((item) => (
                  <li key={item.id} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          item.kind === 'daily_80' ? 'text-amber-800' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {new Date(item.sentAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{item.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
