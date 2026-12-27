import { BellRing, CalendarPlus, X } from 'lucide-react';
import type { AlertItem } from '../types';
import { formatDisplayDate, formatTime12h } from '../utils/dateUtils';

interface NotificationBannerProps {
  toasts: AlertItem[];
  onDismiss: (alertId: string) => void;
  onViewAlert: (alert: AlertItem) => void;
  onExportIcs: (reminderId: string) => void;
}

export function NotificationBanner({
  toasts,
  onDismiss,
  onViewAlert,
  onExportIcs,
}: NotificationBannerProps) {
  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Live reminder notifications"
      className="fixed right-4 bottom-4 z-40 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#C9C0AF] bg-[#FCFBF8] p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6220]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#8F6220]">
                  Reminder due · {formatDisplayDate(toast.date)} at {formatTime12h(toast.time)}
                </p>
                <p className="mt-1 font-serif text-base font-medium text-[#201E1B]">
                  {toast.title}
                </p>
                {toast.message && (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#59534B]">
                    {toast.message}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={`Dismiss notification '${toast.title}'`}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#59534B] hover:bg-[#ECE7DC] hover:text-[#201E1B]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3 pl-6 text-xs font-medium">
            <button
              type="button"
              onClick={() => onViewAlert(toast)}
              className="cursor-pointer text-[#2B4C3F] underline underline-offset-2 hover:text-[#1F382E]"
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => onExportIcs(toast.reminderId)}
              className="inline-flex cursor-pointer items-center gap-1 text-[#59534B] hover:text-[#201E1B]"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Export .ics
            </button>
          </div>
        </div>
      ))}
    </aside>
  );
}
