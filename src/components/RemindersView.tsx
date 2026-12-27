import { useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarPlus,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import { MOOD_MAP, type DiaryEntry, type Reminder } from '../types';
import {
  combineDateAndTime,
  formatDisplayDate,
  formatTime12h,
  getOnThisDayMatches,
  isValidDateKey,
  isValidTimeString,
} from '../utils/dateUtils';
import { stripHtmlToText } from '../utils/richTextUtils';

interface RemindersViewProps {
  todayKey: string;
  entries: DiaryEntry[];
  reminders: Reminder[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => void;
  onAddReminder: (payload: {
    entryId: string | null;
    title: string;
    date: string;
    time: string;
    note: string;
  }) => void;
  onToggleComplete: (reminderId: string) => void;
  onSnoozeReminder: (reminderId: string, minutes: number) => void;
  onDeleteReminder: (reminderId: string) => void;
  onExportReminderIcs: (reminder: Reminder) => void;
  onExportAllIcs: () => void;
  onOpenEntry: (entryId: string) => void;
}

export function RemindersView({
  todayKey,
  entries,
  reminders,
  notificationPermission,
  onRequestNotificationPermission,
  onAddReminder,
  onToggleComplete,
  onSnoozeReminder,
  onDeleteReminder,
  onExportReminderIcs,
  onExportAllIcs,
  onOpenEntry,
}: RemindersViewProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('09:00');
  const [note, setNote] = useState('');
  const [entryId, setEntryId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const nowMs = Date.now();
  const entriesById: Record<string, DiaryEntry | undefined> = {};
  for (const entry of entries) entriesById[entry.id] = entry;

  const dueReminders = reminders
    .filter((r) => !r.completed && combineDateAndTime(r.date, r.time).getTime() <= nowMs)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const upcomingReminders = reminders
    .filter((r) => !r.completed && combineDateAndTime(r.date, r.time).getTime() > nowMs)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const completedReminders = reminders
    .filter((r) => r.completed)
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  const onThisDay = getOnThisDayMatches(entries, todayKey);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Please enter a reminder title.');
      return;
    }
    if (!isValidDateKey(date) || !isValidTimeString(time)) {
      setError('Please choose a valid date and time.');
      return;
    }
    setError(null);
    onAddReminder({
      entryId: entryId || null,
      title: title.trim(),
      date,
      time,
      note: note.trim(),
    });
    setTitle('');
    setNote('');
    setEntryId('');
  };

  const renderReminderRow = (rem: Reminder, variant: 'due' | 'upcoming' | 'completed') => {
    const linked = rem.entryId ? entriesById[rem.entryId] : undefined;
    return (
      <li
        key={rem.id}
        className="flex flex-wrap items-start justify-between gap-4 py-4"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <input
            type="checkbox"
            checked={rem.completed}
            onChange={() => onToggleComplete(rem.id)}
            aria-label={`Mark reminder '${rem.title}' as ${rem.completed ? 'incomplete' : 'complete'}`}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#2B4C3F]"
          />
          <div className="min-w-0">
            <p
              className={`font-serif text-[1.05rem] font-medium ${
                rem.completed ? 'text-[#777066] line-through' : 'text-[#201E1B]'
              }`}
            >
              {rem.title}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#59534B]">
              <span
                className={`tabular-nums font-medium ${
                  variant === 'due' ? 'text-[#8B2D36]' : variant === 'upcoming' ? 'text-[#8F6220]' : 'text-[#777066]'
                }`}
              >
                {variant === 'due' ? 'Due · ' : ''}
                {formatDisplayDate(rem.date)} at {formatTime12h(rem.time)}
              </span>
              {linked && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenEntry(linked.id)}
                    className="cursor-pointer text-[#2B4C3F] underline underline-offset-2 hover:text-[#1F382E]"
                  >
                    {linked.title}
                  </button>
                </>
              )}
            </div>
            {rem.note && <p className="mt-1 text-sm text-[#59534B]">{rem.note}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {variant === 'due' && (
            <button
              type="button"
              onClick={() => onSnoozeReminder(rem.id, 60)}
              aria-label={`Snooze '${rem.title}' for 1 hour`}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-[#DDD6C8] bg-[#FCFBF8] px-2.5 text-xs font-medium text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Snooze 1h
            </button>
          )}
          <button
            type="button"
            onClick={() => onExportReminderIcs(rem)}
            aria-label={`Export .ics for '${rem.title}'`}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#DDD6C8] bg-[#FCFBF8] px-2.5 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#2B4C3F]" aria-hidden="true" />
            Export .ics
          </button>
          <button
            type="button"
            onClick={() => onDeleteReminder(rem.id)}
            aria-label={`Delete reminder '${rem.title}'`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#777066] transition-colors hover:bg-[#8B2D36]/10 hover:text-[#8B2D36]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        {/* Header & Browser Notification Permission strip */}
        <section className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-serif text-[clamp(1.5rem,2.4vw,2rem)] font-medium tracking-[-0.015em] text-[#201E1B]">
                Reminders &amp; Alerts
              </h1>
              <p className="mt-1 max-w-xl text-sm text-[#59534B]">
                Receive desktop and in-app alerts while Daybook is open, or export any scheduled date as an .ics file for Google Calendar or Apple Calendar push notifications.
              </p>
            </div>
            {reminders.some((r) => !r.completed) && (
              <button
                type="button"
                onClick={onExportAllIcs}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3.5 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
              >
                <CalendarPlus className="h-4 w-4 text-[#2B4C3F]" aria-hidden="true" />
                Export all (.ics)
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE7DC] pt-4">
            <div className="flex items-center gap-2.5 text-sm">
              {notificationPermission === 'granted' ? (
                <>
                  <Bell className="h-4 w-4 text-[#2B4C3F]" aria-hidden="true" />
                  <span className="text-[#201E1B]">
                    Desktop notifications are enabled while Daybook is open.
                  </span>
                </>
              ) : notificationPermission === 'denied' ? (
                <>
                  <BellOff className="h-4 w-4 text-[#8B2D36]" aria-hidden="true" />
                  <span className="text-[#59534B]">
                    Browser notifications are blocked in browser settings. In-app alerts and the Unread Alerts drawer still work.
                  </span>
                </>
              ) : notificationPermission === 'unsupported' ? (
                <>
                  <BellOff className="h-4 w-4 text-[#777066]" aria-hidden="true" />
                  <span className="text-[#59534B]">
                    Desktop notifications are unavailable in this browser. In-app alerts and .ics export remain available.
                  </span>
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4 text-[#8F6220]" aria-hidden="true" />
                  <span className="text-[#59534B]">
                    Enable browser notifications to get desktop alerts at the scheduled minute.
                  </span>
                </>
              )}
            </div>

            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="cursor-pointer rounded-lg bg-[#2B4C3F] px-3.5 py-2 text-xs font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
              >
                Enable notifications
              </button>
            )}
          </div>
        </section>

        {/* Due & Missed */}
        <section className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6">
          <h2 className="font-serif text-lg font-medium text-[#201E1B]">
            Due &amp; missed ({dueReminders.length})
          </h2>
          {dueReminders.length === 0 ? (
            <p className="mt-3 text-sm text-[#777066]">
              You’re all caught up—no reminders are waiting right now.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#ECE7DC]">
              {dueReminders.map((rem) => renderReminderRow(rem, 'due'))}
            </ul>
          )}
        </section>

        {/* Upcoming */}
        <section className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6">
          <h2 className="font-serif text-lg font-medium text-[#201E1B]">
            Upcoming ({upcomingReminders.length})
          </h2>
          {upcomingReminders.length === 0 ? (
            <p className="mt-3 text-sm text-[#777066]">
              No upcoming reminders scheduled. Add one on the right or attach it to a diary page.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#ECE7DC]">
              {upcomingReminders.map((rem) => renderReminderRow(rem, 'upcoming'))}
            </ul>
          )}
        </section>

        {/* Completed */}
        {completedReminders.length > 0 && (
          <section className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6">
            <h2 className="font-serif text-lg font-medium text-[#201E1B]">
              Completed ({completedReminders.length})
            </h2>
            <ul className="mt-2 divide-y divide-[#ECE7DC]">
              {completedReminders.map((rem) => renderReminderRow(rem, 'completed'))}
            </ul>
          </section>
        )}
      </div>

      {/* Right sidebar: Create reminder + On This Day */}
      <div className="space-y-6">
        <form
          onSubmit={handleSubmit}
          className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6"
          noValidate
        >
          <h2 className="font-serif text-lg font-medium text-[#201E1B]">Schedule a reminder</h2>
          <p className="mt-1 text-xs text-[#59534B]">
            Set a date and time for a standalone nudge or an entry check-in.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#8B2D36]/30 bg-[#8B2D36]/8 px-3 py-2 text-xs text-[#8B2D36]"
            >
              {error}
            </p>
          )}

          <div className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="new-rem-title" className="block text-xs font-medium text-[#59534B]">
                Title
              </label>
              <input
                id="new-rem-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Re-read December notes"
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-rem-date" className="block text-xs font-medium text-[#59534B]">
                  Date
                </label>
                <input
                  id="new-rem-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-2.5 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-rem-time" className="block text-xs font-medium text-[#59534B]">
                  Time
                </label>
                <input
                  id="new-rem-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-2.5 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="new-rem-entry" className="block text-xs font-medium text-[#59534B]">
                Link to entry (optional)
              </label>
              <select
                id="new-rem-entry"
                value={entryId}
                onChange={(e) => setEntryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              >
                <option value="">No linked entry</option>
                {entries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.date} — {entry.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-rem-note" className="block text-xs font-medium text-[#59534B]">
                Note (optional)
              </label>
              <textarea
                id="new-rem-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Context included in alert and exported .ics"
                className="mt-1 w-full resize-none rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2B4C3F] px-4 py-2.5 text-sm font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add reminder
            </button>
          </div>
        </form>

        {/* On This Day flashback */}
        <section className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-6">
          <h2 className="font-serif text-lg font-medium text-[#201E1B]">On this day</h2>
          <p className="mt-0.5 text-xs text-[#59534B]">
            Memories written on {formatDisplayDate(todayKey).split(',')[0]} in previous years.
          </p>
          {onThisDay.length === 0 ? (
            <p className="mt-3 text-sm text-[#777066]">
              No past-year entries share today’s date yet. Keep writing and future years will surface here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#ECE7DC]">
              {onThisDay.map((entry) => {
                const mood = MOOD_MAP[entry.mood];
                const excerpt = stripHtmlToText(entry.contentHtml);
                return (
                  <li key={entry.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => onOpenEntry(entry.id)}
                      className="w-full cursor-pointer text-left transition-opacity hover:opacity-75"
                    >
                      <p className="tabular-nums text-xs text-[#8F6220]">
                        {entry.date.slice(0, 4)} · {mood.symbol} {mood.label}
                      </p>
                      <p className="mt-0.5 font-serif text-base font-medium text-[#201E1B]">
                        {entry.title}
                      </p>
                      {excerpt && (
                        <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-[#59534B]">
                          {excerpt}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
