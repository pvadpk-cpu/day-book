import { useState } from 'react';
import {
  BellPlus,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { MOOD_MAP, type DiaryEntry, type Reminder } from '../types';
import {
  formatLongDate,
  formatMonthYear,
  formatTime12h,
  getMonthGrid,
  isValidTimeString,
  SHORT_WEEKDAYS,
} from '../utils/dateUtils';
import { stripHtmlToText } from '../utils/richTextUtils';

interface CalendarViewProps {
  year: number;
  monthIndex: number;
  todayKey: string;
  selectedDate: string;
  entries: DiaryEntry[];
  reminders: Reminder[];
  onShiftMonth: (delta: number) => void;
  onJumpToday: () => void;
  onSelectDate: (dateKey: string) => void;
  onOpenEntry: (entryId: string) => void;
  onNewEntryForDate: (dateKey: string) => void;
  onAddReminderForDate: (payload: {
    entryId: string | null;
    title: string;
    date: string;
    time: string;
    note: string;
  }) => void;
  onToggleReminderComplete: (reminderId: string) => void;
  onDeleteReminder: (reminderId: string) => void;
  onExportReminderIcs: (reminder: Reminder) => void;
  onExportDateIcs: (dateKey: string, dayReminders: Reminder[], dayEntries: DiaryEntry[]) => void;
}

export function CalendarView({
  year,
  monthIndex,
  todayKey,
  selectedDate,
  entries,
  reminders,
  onShiftMonth,
  onJumpToday,
  onSelectDate,
  onOpenEntry,
  onNewEntryForDate,
  onAddReminderForDate,
  onToggleReminderComplete,
  onDeleteReminder,
  onExportReminderIcs,
  onExportDateIcs,
}: CalendarViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState('09:00');
  const [remNote, setRemNote] = useState('');
  const [remError, setRemError] = useState<string | null>(null);

  const cells = getMonthGrid(year, monthIndex, todayKey);

  const entriesByDate: Record<string, DiaryEntry[]> = {};
  for (const entry of entries) {
    if (!entriesByDate[entry.date]) entriesByDate[entry.date] = [];
    entriesByDate[entry.date].push(entry);
  }

  const remindersByDate: Record<string, Reminder[]> = {};
  for (const reminder of reminders) {
    if (!remindersByDate[reminder.date]) remindersByDate[reminder.date] = [];
    remindersByDate[reminder.date].push(reminder);
  }

  const selectedEntries = entriesByDate[selectedDate] ?? [];
  const selectedReminders = (remindersByDate[selectedDate] ?? []).sort((a, b) =>
    a.time.localeCompare(b.time)
  );

  const monthEntryCount = entries.filter(
    (e) =>
      Number(e.date.slice(0, 4)) === year && Number(e.date.slice(5, 7)) === monthIndex + 1
  ).length;
  const monthReminderCount = reminders.filter(
    (r) =>
      Number(r.date.slice(0, 4)) === year && Number(r.date.slice(5, 7)) === monthIndex + 1
  ).length;

  const handleAddReminder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!remTitle.trim()) {
      setRemError('Please enter a reminder title.');
      return;
    }
    if (!isValidTimeString(remTime)) {
      setRemError('Please enter a valid time.');
      return;
    }
    setRemError(null);
    onAddReminderForDate({
      entryId: null,
      title: remTitle.trim(),
      date: selectedDate,
      time: remTime,
      note: remNote.trim(),
    });
    setRemTitle('');
    setRemNote('');
    setShowAddForm(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Full monthly calendar grid */}
      <section className="paper-grain rounded-xl border border-[#DDD6C8] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECE7DC] pb-4">
          <div>
            <h1 className="font-serif text-[clamp(1.5rem,2.4vw,2rem)] font-medium tracking-[-0.015em] text-[#201E1B]">
              {formatMonthYear(year, monthIndex)}
            </h1>
            <p className="tabular-nums mt-0.5 text-xs text-[#59534B]">
              {monthEntryCount} {monthEntryCount === 1 ? 'entry' : 'entries'} · {monthReminderCount}{' '}
              {monthReminderCount === 1 ? 'reminder' : 'reminders'} this month
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onJumpToday}
              className="cursor-pointer rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-1.5 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
            >
              Today
            </button>
            <div className="flex items-center rounded-lg border border-[#DDD6C8] bg-[#FCFBF8]">
              <button
                type="button"
                onClick={() => onShiftMonth(-1)}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-l-lg text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onShiftMonth(1)}
                aria-label="Next month"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-r-lg border-l border-[#ECE7DC] text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Weekday labels */}
        <div className="mt-4 grid grid-cols-7 text-center text-xs font-medium text-[#59534B]">
          {SHORT_WEEKDAYS.map((day) => (
            <div key={day} className="pb-2">
              <span className="hidden sm:inline">{day}</span>
              <span className="sm:hidden">{day.slice(0, 1)}</span>
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 border-t border-l border-[#ECE7DC]">
          {cells.map((cell) => {
            const dayEntries = entriesByDate[cell.dateKey] ?? [];
            const dayReminders = remindersByDate[cell.dateKey] ?? [];
            const isSelected = selectedDate === cell.dateKey;
            const summaryLabels: string[] = [];
            if (dayEntries.length > 0) {
              summaryLabels.push(`${dayEntries.length} ${dayEntries.length === 1 ? 'entry' : 'entries'}`);
            }
            if (dayReminders.length > 0) {
              summaryLabels.push(
                `${dayReminders.length} ${dayReminders.length === 1 ? 'reminder' : 'reminders'}`
              );
            }

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDate(cell.dateKey)}
                aria-pressed={isSelected}
                aria-label={`${cell.dateKey}${summaryLabels.length ? `, ${summaryLabels.join(', ')}` : ''}`}
                className={`group flex min-h-[68px] cursor-pointer flex-col items-start border-r border-b border-[#ECE7DC] p-1.5 text-left transition-colors sm:min-h-[104px] sm:p-2 ${
                  isSelected
                    ? 'bg-[#2B4C3F]/8 ring-1 ring-inset ring-[#2B4C3F]'
                    : cell.isCurrentMonth
                    ? 'bg-[#FCFBF8] hover:bg-[#F7F4ED]'
                    : 'bg-[#F4F1EA]/65 hover:bg-[#ECE7DC]/70'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`tabular-nums inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-md px-1 text-xs font-medium ${
                      cell.isToday
                        ? 'bg-[#2B4C3F] text-[#FCFBF8]'
                        : cell.isCurrentMonth
                        ? 'text-[#201E1B]'
                        : 'text-[#8E877C]'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {(dayEntries.length > 0 || dayReminders.length > 0) && (
                    <span className="flex items-center gap-1" aria-hidden="true">
                      {dayEntries.length > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2B4C3F]" />
                      )}
                      {dayReminders.length > 0 && (
                        <span className="h-1.5 w-1.5 rotate-45 bg-[#8F6220]" />
                      )}
                    </span>
                  )}
                </div>

                {/* Desktop inline preview labels (unboxed text) */}
                <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                  {dayEntries.slice(0, 2).map((entry) => (
                    <p
                      key={entry.id}
                      className="line-clamp-2 text-[11px] leading-[1.25] font-medium text-[#2B4C3F]"
                    >
                      {entry.title}
                    </p>
                  ))}
                  {dayReminders.slice(0, 1).map((rem) => (
                    <p
                      key={rem.id}
                      className={`tabular-nums line-clamp-2 text-[10.5px] leading-[1.25] ${
                        rem.completed ? 'text-[#8E877C] line-through' : 'text-[#8F6220]'
                      }`}
                    >
                      {formatTime12h(rem.time)} {rem.title}
                    </p>
                  ))}
                  {dayEntries.length + dayReminders.length > 3 && (
                    <p className="tabular-nums text-[10px] text-[#777066]">
                      +{dayEntries.length + dayReminders.length - 3} more
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-[#59534B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2B4C3F]" aria-hidden="true" />
            Diary entry
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rotate-45 bg-[#8F6220]" aria-hidden="true" />
            Scheduled reminder
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded bg-[#2B4C3F]" aria-hidden="true" />
            Today
          </span>
        </div>
      </section>

      {/* Day inspector panel */}
      <aside
        aria-label="Selected day details"
        className="paper-grain flex flex-col rounded-xl border border-[#DDD6C8] p-5 sm:p-6"
      >
        <div className="border-b border-[#ECE7DC] pb-4">
          <p className="text-xs font-medium text-[#59534B]">Selected day</p>
          <h2 className="mt-1 font-serif text-xl font-medium text-[#201E1B]">
            {formatLongDate(selectedDate)}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNewEntryForDate(selectedDate)}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2B4C3F] px-3 text-xs font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Write entry
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
            >
              <BellPlus className="h-3.5 w-3.5 shrink-0 text-[#8F6220]" aria-hidden="true" />
              Add reminder
            </button>
          </div>
          {(selectedReminders.length > 0 || selectedEntries.length > 0) && (
            <button
              type="button"
              onClick={() => onExportDateIcs(selectedDate, selectedReminders, selectedEntries)}
              className="mt-2 inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDD6C8] bg-[#F7F4ED] px-3 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
            >
              <CalendarPlus className="h-3.5 w-3.5 shrink-0 text-[#2B4C3F]" aria-hidden="true" />
              Export day to calendar (.ics)
            </button>
          )}
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddReminder}
            className="mt-4 space-y-3 rounded-lg border border-[#DDD6C8] bg-[#F7F4ED] p-4"
            noValidate
          >
            {remError && (
              <p role="alert" className="text-xs text-[#8B2D36]">
                {remError}
              </p>
            )}
            <div>
              <label htmlFor="cal-rem-title" className="block text-xs font-medium text-[#59534B]">
                Reminder title
              </label>
              <input
                id="cal-rem-title"
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="e.g., Afternoon journal pause"
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cal-rem-time" className="block text-xs font-medium text-[#59534B]">
                Time
              </label>
              <input
                id="cal-rem-time"
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cal-rem-note" className="block text-xs font-medium text-[#59534B]">
                Note (optional)
              </label>
              <input
                id="cal-rem-note"
                type="text"
                value={remNote}
                onChange={(e) => setRemNote(e.target.value)}
                placeholder="Shown in alert and exported .ics"
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-[#59534B] hover:text-[#201E1B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-md bg-[#2B4C3F] px-3 py-1.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#1F382E]"
              >
                Save reminder
              </button>
            </div>
          </form>
        )}

        {/* Day diary entries */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold text-[#59534B]">
            Diary entries ({selectedEntries.length})
          </h3>
          {selectedEntries.length === 0 ? (
            <p className="mt-2 text-sm text-[#777066]">No entries written on this day yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#ECE7DC]">
              {selectedEntries.map((entry) => {
                const mood = MOOD_MAP[entry.mood];
                const excerpt = stripHtmlToText(entry.contentHtml);
                return (
                  <li key={entry.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => onOpenEntry(entry.id)}
                      aria-label={`Open entry '${entry.title}'`}
                      className="w-full cursor-pointer text-left transition-opacity hover:opacity-75"
                    >
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#59534B]">
                        <span aria-hidden="true">{mood.symbol}</span>
                        <span>{mood.label}</span>
                      </p>
                      <p className="mt-0.5 font-serif text-base font-medium text-[#201E1B]">
                        {entry.title}
                      </p>
                      {excerpt && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#59534B]">
                          {excerpt}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Day scheduled reminders */}
        <div className="mt-6 border-t border-[#ECE7DC] pt-5">
          <h3 className="text-xs font-semibold text-[#59534B]">
            Reminders ({selectedReminders.length})
          </h3>
          {selectedReminders.length === 0 ? (
            <p className="mt-2 text-sm text-[#777066]">Nothing scheduled for this day.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#ECE7DC]">
              {selectedReminders.map((rem) => (
                <li key={rem.id} className="py-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={rem.completed}
                      onChange={() => onToggleReminderComplete(rem.id)}
                      aria-label={`Mark reminder '${rem.title}' as ${rem.completed ? 'incomplete' : 'complete'}`}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#2B4C3F]"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          rem.completed ? 'text-[#777066] line-through' : 'text-[#201E1B]'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <p className="tabular-nums mt-0.5 text-xs text-[#8F6220]">
                        {formatTime12h(rem.time)}
                      </p>
                      {rem.note && (
                        <p className="mt-1 text-xs leading-relaxed text-[#59534B]">{rem.note}</p>
                      )}
                      <div className="mt-2 flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => onExportReminderIcs(rem)}
                          aria-label={`Export .ics for '${rem.title}'`}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2B4C3F] hover:underline"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          Export .ics
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(rem.id)}
                          aria-label={`Delete reminder '${rem.title}'`}
                          className="inline-flex cursor-pointer items-center gap-1 text-[#777066] hover:text-[#8B2D36]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </div>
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
