import { useEffect, useMemo, useState } from 'react';
import {
  BellPlus,
  BookOpen,
  CalendarPlus,
  Check,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { MOOD_MAP, MOODS, type DiaryEntry, type MoodId, type Reminder } from '../types';
import {
  formatDisplayDate,
  formatLongDate,
  formatTime12h,
  isValidDateKey,
  isValidTimeString,
} from '../utils/dateUtils';
import { countWords, sanitizeRichHtml } from '../utils/richTextUtils';
import { RichTextEditor } from './RichTextEditor';

const EMPTY_NOTEBOOK_IMAGE = '/src/assets/images/empty_state_notebook_1798368719056.jpg';

function getNextHourTime(): string {
  const next = new Date(Date.now() + 60 * 60 * 1000);
  const hh = String(next.getHours()).padStart(2, '0');
  return `${hh}:00`;
}

interface DraftState {
  title: string;
  date: string;
  mood: MoodId;
  contentHtml: string;
  attachReminder: boolean;
  reminderTitle: string;
  reminderDate: string;
  reminderTime: string;
  reminderNote: string;
}

interface EntrySheetProps {
  entry: DiaryEntry | null;
  isNew: boolean;
  isEditing: boolean;
  defaultDate: string;
  linkedReminders: Reminder[];
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEntry: (payload: {
    id: string | null;
    title: string;
    date: string;
    mood: MoodId;
    contentHtml: string;
    newReminder?: { title: string; date: string; time: string; note: string } | null;
  }) => void;
  onDeleteEntry: (entry: DiaryEntry) => void;
  onAddReminder: (payload: {
    entryId: string;
    title: string;
    date: string;
    time: string;
    note: string;
  }) => void;
  onToggleReminderComplete: (reminderId: string) => void;
  onDeleteReminder: (reminderId: string) => void;
  onExportReminderIcs: (reminder: Reminder) => void;
  onCreateNewEntry: () => void;
}

export function EntrySheet({
  entry,
  isNew,
  isEditing,
  defaultDate,
  linkedReminders,
  onStartEdit,
  onCancelEdit,
  onSaveEntry,
  onDeleteEntry,
  onAddReminder,
  onToggleReminderComplete,
  onDeleteReminder,
  onExportReminderIcs,
  onCreateNewEntry,
}: EntrySheetProps) {
  const [draft, setDraft] = useState<DraftState>({
    title: '',
    date: defaultDate,
    mood: 'calm',
    contentHtml: '',
    attachReminder: false,
    reminderTitle: '',
    reminderDate: defaultDate,
    reminderTime: '09:00',
    reminderNote: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  // Inline reminder form for read mode
  const [showQuickReminder, setShowQuickReminder] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDate, setQuickDate] = useState(defaultDate);
  const [quickTime, setQuickTime] = useState('09:00');
  const [quickNote, setQuickNote] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    setShowQuickReminder(false);
    setQuickError(null);

    if (isNew) {
      setDraft({
        title: '',
        date: defaultDate,
        mood: 'calm',
        contentHtml: '',
        attachReminder: false,
        reminderTitle: '',
        reminderDate: defaultDate,
        reminderTime: getNextHourTime(),
        reminderNote: '',
      });
    } else if (entry) {
      setDraft({
        title: entry.title,
        date: entry.date,
        mood: entry.mood,
        contentHtml: sanitizeRichHtml(entry.contentHtml),
        attachReminder: false,
        reminderTitle: '',
        reminderDate: entry.date,
        reminderTime: '09:00',
        reminderNote: '',
      });
      setQuickDate(entry.date);
      setQuickTitle(`Revisit: ${entry.title}`);
    }
  }, [entry, isNew, isEditing, defaultDate]);

  const sanitizedReadHtml = useMemo(
    () => (entry ? sanitizeRichHtml(entry.contentHtml) : ''),
    [entry]
  );

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = draft.title.trim();
    if (!trimmedTitle) {
      setFormError('Please add a title for this diary entry.');
      return;
    }
    if (!isValidDateKey(draft.date)) {
      setFormError('Please choose a valid entry date.');
      return;
    }

    let newReminder: { title: string; date: string; time: string; note: string } | null = null;
    if (draft.attachReminder) {
      if (!isValidDateKey(draft.reminderDate) || !isValidTimeString(draft.reminderTime)) {
        setFormError('Please provide a valid reminder date and time.');
        return;
      }
      newReminder = {
        title: draft.reminderTitle.trim() || `Revisit: ${trimmedTitle}`,
        date: draft.reminderDate,
        time: draft.reminderTime,
        note: draft.reminderNote.trim(),
      };
    }

    setFormError(null);
    onSaveEntry({
      id: isNew ? null : entry?.id ?? null,
      title: trimmedTitle,
      date: draft.date,
      mood: draft.mood,
      contentHtml: sanitizeRichHtml(draft.contentHtml),
      newReminder,
    });
  };

  const handleQuickReminderSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!entry) return;
    if (!quickTitle.trim()) {
      setQuickError('Please add a short label for this reminder.');
      return;
    }
    if (!isValidDateKey(quickDate) || !isValidTimeString(quickTime)) {
      setQuickError('Please enter a valid date and time.');
      return;
    }
    setQuickError(null);
    onAddReminder({
      entryId: entry.id,
      title: quickTitle.trim(),
      date: quickDate,
      time: quickTime,
      note: quickNote.trim(),
    });
    setQuickNote('');
    setQuickTitle(`Revisit: ${entry.title}`);
    setShowQuickReminder(false);
  };

  // Empty state when nothing is selected and not creating a new entry
  if (!entry && !isNew) {
    return (
      <div className="paper-grain flex min-h-[520px] flex-col items-center justify-center rounded-xl border border-[#DDD6C8] px-6 py-12 text-center">
        <div className="w-full max-w-[300px] overflow-hidden rounded-lg border border-[#DDD6C8] bg-[#ECE7DC]">
          {!imageFailed ? (
            <img
              src={EMPTY_NOTEBOOK_IMAGE}
              alt="Closed forest-green linen diary with a brass bookmark on stone"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-[#ECE7DC] text-[#59534B]">
              <BookOpen className="h-8 w-8" aria-hidden="true" />
              <span className="font-serif text-sm">Daybook volume</span>
            </div>
          )}
        </div>
        <h2 className="mt-6 font-serif text-2xl font-medium text-[#201E1B]">
          Open a page or begin a new one
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#59534B]">
          Select an entry from the list to read its full notes and attached reminders, or start writing for today.
        </p>
        <button
          type="button"
          onClick={onCreateNewEntry}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2B4C3F] px-5 py-2.5 text-sm font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Write today’s entry
        </button>
      </div>
    );
  }

  // Edit / Create mode
  if (isEditing || isNew) {
    const wordCount = countWords(draft.contentHtml);
    return (
      <form
        onSubmit={handleSave}
        className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-8"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE7DC] pb-4">
          <div>
            <p className="text-xs font-medium text-[#59534B]">
              {isNew ? 'New diary page' : 'Editing entry'} · {formatDisplayDate(draft.date)}
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-medium text-[#201E1B]">
              {isNew ? 'Write an entry' : draft.title || 'Untitled Entry'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelEdit}
              className="cursor-pointer rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3.5 py-2 text-sm font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2B4C3F] px-4 py-2 text-sm font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Save Entry
            </button>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#8B2D36]/30 bg-[#8B2D36]/8 px-4 py-2.5 text-sm text-[#8B2D36]"
          >
            {formError}
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-[1fr_180px]">
          <div>
            <label htmlFor="entry-title-input" className="block text-xs font-medium text-[#59534B]">
              Title
            </label>
            <input
              id="entry-title-input"
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Give this page a memorable title"
              required
              className="mt-1.5 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3.5 py-2.5 font-serif text-lg text-[#201E1B] placeholder:text-[#8E877C] focus:border-[#2B4C3F] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="entry-date-input" className="block text-xs font-medium text-[#59534B]">
              Date
            </label>
            <input
              id="entry-date-input"
              type="date"
              value={draft.date}
              onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
              required
              className="tabular-nums mt-1.5 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2.5 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
            />
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className="text-xs font-medium text-[#59534B]">Mood</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {MOODS.map((mood) => {
              const active = draft.mood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, mood: mood.id }))}
                  aria-pressed={active}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#2B4C3F] bg-[#2B4C3F] text-[#FCFBF8]'
                      : 'border-[#DDD6C8] bg-[#FCFBF8] text-[#59534B] hover:border-[#C9C0AF] hover:text-[#201E1B]'
                  }`}
                >
                  <span aria-hidden="true">{mood.symbol}</span>
                  {mood.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#59534B]">Journal text</span>
            <span className="tabular-nums text-xs text-[#777066]">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          </div>
          <RichTextEditor
            value={draft.contentHtml}
            onChange={(html) => setDraft((prev) => ({ ...prev, contentHtml: html }))}
          />
        </div>

        {/* Optional reminder attachment directly on creation/editing */}
        <div className="mt-6 border-t border-[#ECE7DC] pt-5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#201E1B]">
            <input
              type="checkbox"
              checked={draft.attachReminder}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  attachReminder: e.target.checked,
                  reminderDate: prev.reminderDate || prev.date,
                  reminderTitle: prev.reminderTitle || (prev.title ? `Revisit: ${prev.title}` : ''),
                }))
              }
              className="h-4 w-4 accent-[#2B4C3F]"
            />
            Attach a scheduled reminder or “On This Day” alert
          </label>

          {draft.attachReminder && (
            <div className="mt-4 grid gap-4 rounded-lg border border-[#DDD6C8] bg-[#F7F4ED] p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="entry-rem-title" className="block text-xs font-medium text-[#59534B]">
                  Reminder label
                </label>
                <input
                  id="entry-rem-title"
                  type="text"
                  value={draft.reminderTitle}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reminderTitle: e.target.value }))
                  }
                  placeholder="e.g., Revisit these notes in one year"
                  className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="entry-rem-date" className="block text-xs font-medium text-[#59534B]">
                  Reminder date
                </label>
                <input
                  id="entry-rem-date"
                  type="date"
                  value={draft.reminderDate}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reminderDate: e.target.value }))
                  }
                  className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="entry-rem-time" className="block text-xs font-medium text-[#59534B]">
                  Reminder time
                </label>
                <input
                  id="entry-rem-time"
                  type="time"
                  value={draft.reminderTime}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reminderTime: e.target.value }))
                  }
                  className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="entry-rem-note" className="block text-xs font-medium text-[#59534B]">
                  Note (optional)
                </label>
                <input
                  id="entry-rem-note"
                  type="text"
                  value={draft.reminderNote}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reminderNote: e.target.value }))
                  }
                  placeholder="Context shown inside the alert and .ics calendar event"
                  className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </form>
    );
  }

  // Read mode for an existing entry
  if (!entry) return null;
  const moodDef = MOOD_MAP[entry.mood];
  const wordCount = countWords(sanitizedReadHtml);

  return (
    <article className="paper-grain rounded-xl border border-[#DDD6C8] p-5 sm:p-7 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE7DC] pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59534B]">
            <span className="tabular-nums font-medium text-[#201E1B]">
              {formatLongDate(entry.date)}
            </span>
            <span aria-hidden="true">·</span>
            <span style={{ color: moodDef.inkColor }} className="inline-flex items-center gap-1 font-medium">
              <span aria-hidden="true">{moodDef.symbol}</span>
              <span>{moodDef.label}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          </div>
          <h1 className="mt-2 font-serif text-[clamp(1.65rem,2.8vw,2.2rem)] leading-tight font-medium tracking-[-0.015em] text-[#201E1B] [text-wrap:balance]">
            {entry.title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`Edit '${entry.title}'`}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDeleteEntry(entry)}
            aria-label={`Delete '${entry.title}'`}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 text-xs font-medium text-[#8B2D36] transition-colors hover:bg-[#8B2D36]/8"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      {/* Rendered safe rich-text entry prose */}
      {sanitizedReadHtml ? (
        <div
          className="editorial-prose mt-6 max-w-[68ch]"
          dangerouslySetInnerHTML={{ __html: sanitizedReadHtml }}
        />
      ) : (
        <p className="mt-6 font-serif text-base italic text-[#777066]">
          This entry has no body text yet. Click Edit to write on this page.
        </p>
      )}

      {/* Attached reminders & .ics export */}
      <section aria-label="Attached reminders" className="mt-8 border-t border-[#ECE7DC] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-medium text-[#201E1B]">
              Scheduled reminders
            </h2>
            <p className="text-xs text-[#59534B]">
              Attach alerts to this page or export an .ics file for phone notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowQuickReminder((prev) => !prev)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 text-xs font-medium text-[#201E1B] transition-colors hover:bg-[#ECE7DC]"
          >
            {showQuickReminder ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Close
              </>
            ) : (
              <>
                <BellPlus className="h-3.5 w-3.5 text-[#2B4C3F]" aria-hidden="true" />
                Add reminder
              </>
            )}
          </button>
        </div>

        {showQuickReminder && (
          <form
            onSubmit={handleQuickReminderSubmit}
            className="mt-4 grid gap-3 rounded-lg border border-[#DDD6C8] bg-[#F7F4ED] p-4 sm:grid-cols-2"
            noValidate
          >
            {quickError && (
              <p role="alert" className="text-xs text-[#8B2D36] sm:col-span-2">
                {quickError}
              </p>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="quick-rem-title" className="block text-xs font-medium text-[#59534B]">
                Reminder title
              </label>
              <input
                id="quick-rem-title"
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="e.g., Read this reflection next year"
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="quick-rem-date" className="block text-xs font-medium text-[#59534B]">
                Date
              </label>
              <input
                id="quick-rem-date"
                type="date"
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="quick-rem-time" className="block text-xs font-medium text-[#59534B]">
                Time
              </label>
              <input
                id="quick-rem-time"
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                className="tabular-nums mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="quick-rem-note" className="block text-xs font-medium text-[#59534B]">
                Note (optional)
              </label>
              <input
                id="quick-rem-note"
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="Optional reminder note"
                className="mt-1 w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-sm text-[#201E1B] focus:border-[#2B4C3F] focus:outline-none"
              />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#2B4C3F] px-4 py-2 text-xs font-medium text-[#FCFBF8] transition-colors hover:bg-[#1F382E]"
              >
                Save reminder
              </button>
            </div>
          </form>
        )}

        {linkedReminders.length === 0 ? (
          <p className="mt-4 text-sm text-[#777066]">
            No reminders attached to this entry yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#ECE7DC] border-t border-b border-[#ECE7DC]">
            {linkedReminders.map((rem) => (
              <li
                key={rem.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={rem.completed}
                    onChange={() => onToggleReminderComplete(rem.id)}
                    aria-label={`Mark reminder '${rem.title}' as ${rem.completed ? 'incomplete' : 'complete'}`}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#2B4C3F]"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        rem.completed ? 'text-[#777066] line-through' : 'text-[#201E1B]'
                      }`}
                    >
                      {rem.title}
                    </p>
                    <p className="tabular-nums mt-0.5 text-xs text-[#59534B]">
                      {formatDisplayDate(rem.date)} · {formatTime12h(rem.time)}
                      {rem.note ? ` · ${rem.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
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
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
