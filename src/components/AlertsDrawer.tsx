import { useEffect, useState } from 'react';
import { Bell, CalendarPlus, CheckCheck, X } from 'lucide-react';
import type { AlertItem } from '../types';
import { formatDisplayDate, formatTime12h } from '../utils/dateUtils';

interface AlertsDrawerProps {
  open: boolean;
  alerts: AlertItem[];
  notificationPermission: NotificationPermission | 'unsupported';
  onClose: () => void;
  onMarkRead: (alertId: string) => void;
  onMarkAllRead: () => void;
  onOpenAlert: (alert: AlertItem) => void;
  onExportIcs: (reminderId: string) => void;
  onRequestPermission: () => void;
}

export function AlertsDrawer({
  open,
  alerts,
  notificationPermission,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenAlert,
  onExportIcs,
  onRequestPermission,
}: AlertsDrawerProps) {
  const [tab, setTab] = useState<'unread' | 'all'>('unread');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unreadAlerts = alerts
    .filter((a) => !a.read)
    .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
  const sortedAll = [...alerts].sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
  const visible = tab === 'unread' ? unreadAlerts : sortedAll;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#201E1B]/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="alerts-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-[#DDD6C8] bg-[#FCFBF8] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#ECE7DC] px-6 py-4">
          <div>
            <h2 id="alerts-drawer-title" className="font-serif text-xl font-medium text-[#201E1B]">
              Unread Alerts
            </h2>
            <p className="tabular-nums text-xs text-[#59534B]">
              {unreadAlerts.length} unread of {alerts.length} total
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts drawer"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Browser notification quick prompt */}
        {notificationPermission === 'default' && (
          <div className="flex items-center justify-between gap-3 border-b border-[#ECE7DC] bg-[#F7F4ED] px-6 py-3">
            <div className="flex items-center gap-2 text-xs text-[#59534B]">
              <Bell className="h-4 w-4 shrink-0 text-[#8F6220]" aria-hidden="true" />
              <span>Enable desktop alerts so scheduled times pop up outside this tab.</span>
            </div>
            <button
              type="button"
              onClick={onRequestPermission}
              className="shrink-0 cursor-pointer rounded-md bg-[#2B4C3F] px-3 py-1.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#1F382E]"
            >
              Allow
            </button>
          </div>
        )}

        {/* Tabs & mark all read */}
        <div className="flex items-center justify-between gap-2 border-b border-[#ECE7DC] px-6 py-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#EFECE4] p-1">
            <button
              type="button"
              onClick={() => setTab('unread')}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                tab === 'unread'
                  ? 'bg-[#FCFBF8] text-[#201E1B] shadow-sm'
                  : 'text-[#59534B] hover:text-[#201E1B]'
              }`}
            >
              Unread ({unreadAlerts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                tab === 'all'
                  ? 'bg-[#FCFBF8] text-[#201E1B] shadow-sm'
                  : 'text-[#59534B] hover:text-[#201E1B]'
              }`}
            >
              All ({alerts.length})
            </button>
          </div>

          {unreadAlerts.length > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#2B4C3F] hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-2">
          {visible.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <Bell className="h-7 w-7 text-[#C9C0AF]" aria-hidden="true" />
              <p className="mt-3 font-serif text-lg font-medium text-[#201E1B]">
                {tab === 'unread' ? 'No unread alerts' : 'No alert history yet'}
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#59534B]">
                Scheduled reminders will collect here when their day and time arrive while Daybook is open.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECE7DC]">
              {visible.map((alert) => (
                <li key={alert.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="tabular-nums text-xs text-[#59534B]">
                        {!alert.read && (
                          <span className="mr-1.5 font-semibold text-[#8B2D36]">Unread · </span>
                        )}
                        {formatDisplayDate(alert.date)} at {formatTime12h(alert.time)}
                      </p>
                      <h3 className="mt-1 font-serif text-base font-medium text-[#201E1B]">
                        {alert.title}
                      </h3>
                      {alert.message && (
                        <p className="mt-1 text-xs leading-relaxed text-[#59534B]">
                          {alert.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onOpenAlert(alert)}
                      className="cursor-pointer text-[#2B4C3F] underline underline-offset-2 hover:text-[#1F382E]"
                    >
                      Open
                    </button>
                    {!alert.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(alert.id)}
                        className="cursor-pointer text-[#59534B] hover:text-[#201E1B]"
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onExportIcs(alert.reminderId)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[#59534B] hover:text-[#201E1B]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Export .ics
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
