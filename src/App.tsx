import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, Search, X } from 'lucide-react';
import {
  MOOD_MAP,
  MOODS,
  type AlertItem,
  type AppData,
  type AppView,
  type DiaryEntry,
  type MoodId,
  type Reminder,
} from './types';
import {
  formatDisplayDate,
  formatLongDate,
  getOnThisDayMatches,
  pad2,
  shiftMonth,
  toDateKey,
} from './utils/dateUtils';
import {
  buildIcsCalendar,
  buildSlugFilename,
  downloadIcsFile,
} from './utils/icsUtils';
import { stripHtmlToText } from './utils/richTextUtils';
import { buildSeedData } from './utils/seedData';
import {
  createBackupPayload,
  createId,
  downloadJsonFile,
  filterEntries,
  getDueReminders,
  loadAppData,
  mergeAppData,
  saveAppData,
} from './utils/storageUtils';
import { AlertsDrawer } from './components/AlertsDrawer';
import { BackupModal } from './components/BackupModal';
import { CalendarView } from './components/CalendarView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EntrySheet } from './components/EntrySheet';
import { MiniCalendar } from './components/MiniCalendar';
import { NotificationBanner } from './components/NotificationBanner';
import { RemindersView } from './components/RemindersView';
import { TopBar } from './components/TopBar';

const HEADER_BOTANICAL_IMAGE = '/src/assets/images/journal_botanical_header_1798368718992.jpg';

function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export default function App() {
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const initialDate = useMemo(() => new Date(), []);

  const [data, setData] = useState<AppData>(() => loadAppData(buildSeedData(new Date())));
  const [activeView, setActiveView] = useState<AppView>('journal');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(() => {
    const initial = loadAppData(buildSeedData(new Date()));
    const sorted = [...initial.entries].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0]?.id ?? null;
  });
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [isEditingEntry, setIsEditingEntry] = useState(false);
  const [newEntryDefaultDate, setNewEntryDefaultDate] = useState(todayKey);

  // Filters & calendar state
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodId | 'all'>('all');
  const [journalDateFilter, setJournalDateFilter] = useState<string | null>(null);
  const [calendarYear, setCalendarYear] = useState(initialDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(initialDate.getMonth());
  const [calendarSelectedDate, setCalendarSelectedDate] = useState(todayKey);

  // Drawers, modals & notifications
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<DiaryEntry | null>(null);
  const [liveToasts, setLiveToasts] = useState<AlertItem[]>([]);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [headerImageFailed, setHeaderImageFailed] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());

  const searchInputRef = useRef<HTMLInputElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback((message: string) => {
    setFeedbackBanner(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackBanner(null);
    }, 3200);
  }, []);

  // Persist to localStorage whenever data changes
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Global keyboard shortcut (Cmd/Ctrl+K) to focus entry search
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setActiveView('journal');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Check due reminders periodically while the app is open
  const dispatchDueAlerts = useCallback(() => {
    const nowMs = Date.now();
    setData((prev) => {
      const due = getDueReminders(prev.reminders, nowMs);
      if (due.length === 0) return prev;

      const nowIso = new Date(nowMs).toISOString();
      const dueIds = new Set(due.map((r) => r.id));

      const newAlerts: AlertItem[] = due.map((reminder) => ({
        id: createId('alert'),
        reminderId: reminder.id,
        entryId: reminder.entryId,
        title: reminder.title,
        message: reminder.note || 'Scheduled Daybook reminder is due now.',
        date: reminder.date,
        time: reminder.time,
        triggeredAt: nowIso,
        read: false,
      }));

      // Trigger browser desktop notification if permitted
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        for (const alert of newAlerts) {
          try {
            new Notification(alert.title, {
              body: alert.message,
              tag: alert.reminderId,
            });
          } catch {
            // Silently skip if Notification constructor is restricted in iframe context
          }
        }
      }

      // Queue in-app live toast stack
      window.setTimeout(() => {
        setLiveToasts((currentToasts) => [...newAlerts, ...currentToasts].slice(0, 4));
      }, 0);

      return {
        ...prev,
        reminders: prev.reminders.map((r) =>
          dueIds.has(r.id) ? { ...r, notifiedAt: nowIso } : r
        ),
        alerts: [...newAlerts, ...prev.alerts],
      };
    });
  }, []);

  useEffect(() => {
    dispatchDueAlerts();
    const interval = window.setInterval(dispatchDueAlerts, 10000);
    return () => window.clearInterval(interval);
  }, [dispatchDueAlerts]);

  // Derived maps & counts
  const entriesById = useMemo(() => {
    const map: Record<string, DiaryEntry | undefined> = {};
    for (const entry of data.entries) map[entry.id] = entry;
    return map;
  }, [data.entries]);

  const entryCountsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of data.entries) {
      map[entry.date] = (map[entry.date] ?? 0) + 1;
    }
    return map;
  }, [data.entries]);

  const reminderCountsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const reminder of data.reminders) {
      if (!reminder.completed) {
        map[reminder.date] = (map[reminder.date] ?? 0) + 1;
      }
    }
    return map;
  }, [data.reminders]);

  const filteredEntries = useMemo(
    () =>
      filterEntries(data.entries, {
        query: searchQuery,
        mood: moodFilter,
        dateKey: journalDateFilter,
      }),
    [data.entries, searchQuery, moodFilter, journalDateFilter]
  );

  const selectedEntry = useMemo(
    () => (selectedEntryId ? entriesById[selectedEntryId] ?? null : null),
    [selectedEntryId, entriesById]
  );

  const linkedReminders = useMemo(() => {
    if (!selectedEntry) return [];
    return data.reminders
      .filter((r) => r.entryId === selectedEntry.id)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [data.reminders, selectedEntry]);

  const unreadAlertsCount = useMemo(
    () => data.alerts.filter((a) => !a.read).length,
    [data.alerts]
  );

  const activeRemindersCount = useMemo(
    () => data.reminders.filter((r) => !r.completed).length,
    [data.reminders]
  );

  const onThisDayMatches = useMemo(
    () => getOnThisDayMatches(data.entries, todayKey),
    [data.entries, todayKey]
  );

  // Handlers
  const handleStartNewEntry = (dateKey?: string) => {
    setActiveView('journal');
    setNewEntryDefaultDate(dateKey ?? journalDateFilter ?? todayKey);
    setSelectedEntryId(null);
    setIsCreatingNew(true);
    setIsEditingEntry(true);
  };

  const handleOpenEntry = (entryId: string) => {
    setActiveView('journal');
    setSelectedEntryId(entryId);
    setIsCreatingNew(false);
    setIsEditingEntry(false);
  };

  const handleSaveEntry = (payload: {
    id: string | null;
    title: string;
    date: string;
    mood: MoodId;
    contentHtml: string;
    newReminder?: { title: string; date: string; time: string; note: string } | null;
  }) => {
    const nowIso = new Date().toISOString();
    const targetId = payload.id ?? createId('entry');

    setData((prev) => {
      const exists = prev.entries.some((e) => e.id === targetId);
      const nextEntries = exists
        ? prev.entries.map((e) =>
            e.id === targetId
              ? {
                  ...e,
                  title: payload.title,
                  date: payload.date,
                  mood: payload.mood,
                  contentHtml: payload.contentHtml,
                  updatedAt: nowIso,
                }
              : e
          )
        : [
            {
              id: targetId,
              title: payload.title,
              date: payload.date,
              mood: payload.mood,
              contentHtml: payload.contentHtml,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...prev.entries,
          ];

      const nextReminders = [...prev.reminders];
      if (payload.newReminder) {
        nextReminders.unshift({
          id: createId('rem'),
          entryId: targetId,
          title: payload.newReminder.title,
          note: payload.newReminder.note,
          date: payload.newReminder.date,
          time: payload.newReminder.time,
          completed: false,
          notifiedAt: null,
          createdAt: nowIso,
        });
      }

      return {
        ...prev,
        entries: nextEntries,
        reminders: nextReminders,
      };
    });

    setSelectedEntryId(targetId);
    setIsCreatingNew(false);
    setIsEditingEntry(false);
    setCalendarSelectedDate(payload.date);
    showFeedback(payload.newReminder ? 'Entry and reminder saved.' : 'Entry saved.');
    window.setTimeout(dispatchDueAlerts, 50);
  };

  const handleConfirmDeleteEntry = () => {
    if (!pendingDeleteEntry) return;
    const deletedId = pendingDeleteEntry.id;
    const deletedTitle = pendingDeleteEntry.title;
    setData((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== deletedId),
      reminders: prev.reminders.map((r) =>
        r.entryId === deletedId ? { ...r, entryId: null } : r
      ),
    }));
    if (selectedEntryId === deletedId) {
      setSelectedEntryId(null);
      setIsEditingEntry(false);
    }
    setPendingDeleteEntry(null);
    showFeedback(`Deleted “${deletedTitle}”.`);
  };

  const handleAddReminder = (payload: {
    entryId: string | null;
    title: string;
    date: string;
    time: string;
    note: string;
  }) => {
    const newReminder: Reminder = {
      id: createId('rem'),
      entryId: payload.entryId,
      title: payload.title,
      note: payload.note,
      date: payload.date,
      time: payload.time,
      completed: false,
      notifiedAt: null,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      reminders: [newReminder, ...prev.reminders],
    }));
    showFeedback(`Reminder scheduled for ${formatDisplayDate(payload.date)}.`);
    window.setTimeout(dispatchDueAlerts, 80);
  };

  const handleToggleReminderComplete = (reminderId: string) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId ? { ...r, completed: !r.completed } : r
      ),
    }));
  };

  const handleSnoozeReminder = (reminderId: string, minutes: number) => {
    const target = new Date(Date.now() + minutes * 60 * 1000);
    const nextDate = toDateKey(target);
    const nextTime = `${pad2(target.getHours())}:${pad2(target.getMinutes())}`;
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId
          ? { ...r, date: nextDate, time: nextTime, notifiedAt: null }
          : r
      ),
    }));
    showFeedback(`Snoozed until ${formatDisplayDate(nextDate)} at ${nextTime}.`);
  };

  const handleDeleteReminder = (reminderId: string) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== reminderId),
      alerts: prev.alerts.filter((a) => a.reminderId !== reminderId),
    }));
    showFeedback('Reminder removed.');
  };

  const handleExportReminderIcs = (reminder: Reminder) => {
    const ics = buildIcsCalendar([reminder], entriesById, 'Daybook Reminder');
    downloadIcsFile(ics, buildSlugFilename('daybook', reminder.title, reminder.date));
    showFeedback(`Exported .ics for “${reminder.title}”.`);
  };

  const handleExportReminderIcsById = (reminderId: string) => {
    const reminder = data.reminders.find((r) => r.id === reminderId);
    if (!reminder) {
      showFeedback('This reminder is no longer available to export.');
      return;
    }
    handleExportReminderIcs(reminder);
  };

  const handleExportDateIcs = (
    dateKey: string,
    dayReminders: Reminder[],
    dayEntries: DiaryEntry[]
  ) => {
    const exportList: Reminder[] =
      dayReminders.length > 0
        ? dayReminders
        : dayEntries.map((entry) => ({
            id: `date_${entry.id}`,
            entryId: entry.id,
            title: entry.title,
            note: stripHtmlToText(entry.contentHtml).slice(0, 200),
            date: dateKey,
            time: '09:00',
            completed: false,
            notifiedAt: null,
            createdAt: entry.createdAt,
          }));
    const ics = buildIcsCalendar(exportList, entriesById, `Daybook ${dateKey}`);
    downloadIcsFile(ics, `daybook-${dateKey}.ics`);
    showFeedback(`Exported ${exportList.length} event${exportList.length === 1 ? '' : 's'} for ${formatDisplayDate(dateKey)}.`);
  };

  const handleExportAllIcs = () => {
    const openReminders = data.reminders.filter((r) => !r.completed);
    if (openReminders.length === 0) return;
    const ics = buildIcsCalendar(openReminders, entriesById, 'Daybook Reminders');
    downloadIcsFile(ics, `daybook-reminders-${todayKey}.ics`);
    showFeedback(`Exported ${openReminders.length} scheduled reminders as .ics.`);
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      showFeedback(
        result === 'granted'
          ? 'Desktop notifications enabled.'
          : 'Notifications were not enabled; in-app alerts remain active.'
      );
    } catch {
      setNotificationPermission('denied');
    }
  };

  const handleMarkAlertRead = (alertId: string) => {
    setData((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, read: true } : a)),
    }));
  };

  const handleMarkAllAlertsRead = () => {
    setData((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, read: true })),
    }));
    showFeedback('All alerts marked as read.');
  };

  const handleOpenAlert = (alert: AlertItem) => {
    handleMarkAlertRead(alert.id);
    setLiveToasts((prev) => prev.filter((t) => t.id !== alert.id));
    setAlertsDrawerOpen(false);
    if (alert.entryId && entriesById[alert.entryId]) {
      handleOpenEntry(alert.entryId);
    } else {
      setCalendarSelectedDate(alert.date);
      setCalendarYear(Number(alert.date.slice(0, 4)));
      setCalendarMonth(Number(alert.date.slice(5, 7)) - 1);
      setActiveView('calendar');
    }
  };

  const handleShiftCalendarMonth = (delta: number) => {
    const next = shiftMonth(calendarYear, calendarMonth, delta);
    setCalendarYear(next.year);
    setCalendarMonth(next.monthIndex);
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCalendarYear(now.getFullYear());
    setCalendarMonth(now.getMonth());
    setCalendarSelectedDate(todayKey);
  };

  const handleExportJsonBackup = () => {
    const payload = createBackupPayload(data);
    downloadJsonFile(payload, `daybook-backup-${todayKey}.json`);
  };

  const handleRestoreData = (incoming: AppData, mode: 'merge' | 'replace') => {
    setData((prev) => (mode === 'merge' ? mergeAppData(prev, incoming) : incoming));
    const sorted = [...incoming.entries].sort((a, b) => b.date.localeCompare(a.date));
    if (mode === 'replace') {
      setSelectedEntryId(sorted[0]?.id ?? null);
      setIsCreatingNew(false);
      setIsEditingEntry(false);
    }
  };

  const hasActiveFilters = Boolean(searchQuery.trim() || moodFilter !== 'all' || journalDateFilter);

  return (
    <div className="min-h-screen bg-[#F4F1EA] text-[#201E1B]">
      <TopBar
        activeView={activeView}
        unreadCount={unreadAlertsCount}
        onSelectView={setActiveView}
        onOpenAlerts={() => setAlertsDrawerOpen(true)}
        onOpenBackup={() => setBackupModalOpen(true)}
        onNewEntry={() => handleStartNewEntry()}
      />

      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Quiet feedback strip for user actions */}
        {feedbackBanner && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-[#2B4C3F]/25 bg-[#FCFBF8] px-4 py-2.5 text-sm text-[#2B4C3F]"
          >
            <span>{feedbackBanner}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              aria-label="Dismiss status message"
              className="cursor-pointer rounded p-1 text-[#59534B] hover:bg-[#ECE7DC]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeView === 'journal' && (
          <div className="space-y-6">
            {/* Calm stationery masthead */}
            <section className="relative overflow-hidden rounded-xl border border-[#DDD6C8] bg-[#FCFBF8]">
              <div className="grid items-stretch lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="flex flex-col justify-center px-6 py-5 sm:px-8">
                  <p className="tabular-nums text-xs font-medium text-[#59534B]">
                    {formatLongDate(todayKey)}
                  </p>
                  <h1 className="mt-1.5 font-serif text-[clamp(1.7rem,3vw,2.35rem)] leading-[1.15] font-medium tracking-[-0.02em] text-[#201E1B] [text-wrap:balance]">
                    A quiet desk for your days and reminders
                  </h1>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#59534B]">
                    <span className="tabular-nums">
                      {data.entries.length} {data.entries.length === 1 ? 'entry' : 'entries'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {activeRemindersCount} scheduled {activeRemindersCount === 1 ? 'reminder' : 'reminders'}
                    </span>
                  </div>
                  {onThisDayMatches.length > 0 && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEntry(onThisDayMatches[0].id)}
                        className="cursor-pointer text-left text-xs font-medium text-[#8F6220] underline underline-offset-2 hover:text-[#6E4A16]"
                      >
                        On this day ({onThisDayMatches[0].date.slice(0, 4)}): {onThisDayMatches[0].title}
                      </button>
                    </div>
                  )}
                </div>

                <div className="hidden border-l border-[#ECE7DC] bg-[#ECE7DC] lg:block">
                  {!headerImageFailed ? (
                    <img
                      src={HEADER_BOTANICAL_IMAGE}
                      alt="Archival cotton stationery paper with a pressed eucalyptus sprig and dark forest-green fountain pen"
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderImageFailed(true)}
                      className="h-full max-h-[178px] w-full object-cover object-right"
                    />
                  ) : (
                    <div className="flex h-full min-h-[150px] items-center justify-center bg-[#ECE7DC] px-6 text-center font-serif text-sm italic text-[#59534B]">
                      Archival cotton rag · Daybook
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Main Journal split workspace */}
            <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* Left Sidebar: Search, Mood Filter, Entry List, Mini Calendar */}
              <aside
                aria-label="Entries and filters"
                className="paper-grain rounded-xl border border-[#DDD6C8] p-5"
              >
                <div className="relative">
                  <label htmlFor="entry-search-input" className="sr-only">
                    Search diary entries
                  </label>
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777066]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    id="entry-search-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search entries…"
                    className="w-full rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] py-2 pr-8 pl-9 text-sm text-[#201E1B] placeholder:text-[#8E877C] focus:border-[#2B4C3F] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-[#777066] hover:bg-[#ECE7DC] hover:text-[#201E1B]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Interactive mood filter buttons */}
                <div
                  role="group"
                  aria-label="Filter entries by mood"
                  className="mt-3 flex flex-wrap gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setMoodFilter('all')}
                    aria-pressed={moodFilter === 'all'}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      moodFilter === 'all'
                        ? 'bg-[#2B4C3F] text-[#FCFBF8]'
                        : 'bg-[#EFECE4] text-[#59534B] hover:text-[#201E1B]'
                    }`}
                  >
                    All
                  </button>
                  {MOODS.map((mood) => {
                    const active = moodFilter === mood.id;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        onClick={() => setMoodFilter(mood.id)}
                        aria-pressed={active}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#2B4C3F] text-[#FCFBF8]'
                            : 'bg-[#EFECE4] text-[#59534B] hover:text-[#201E1B]'
                        }`}
                      >
                        <span aria-hidden="true" className="mr-1">
                          {mood.symbol}
                        </span>
                        {mood.label}
                      </button>
                    );
                  })}
                </div>

                {/* Active date filter readout */}
                {journalDateFilter && (
                  <div className="mt-3 flex items-center justify-between border-t border-[#ECE7DC] pt-3 text-xs text-[#201E1B]">
                    <span className="tabular-nums">
                      Showing: <strong>{formatDisplayDate(journalDateFilter)}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setJournalDateFilter(null)}
                      className="cursor-pointer font-medium text-[#2B4C3F] underline underline-offset-2"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {/* Entry list */}
                <div className="mt-4">
                  <div className="flex items-center justify-between pb-2 text-xs font-medium text-[#59534B]">
                    <span>
                      Entries ({filteredEntries.length})
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setMoodFilter('all');
                          setJournalDateFilter(null);
                        }}
                        className="cursor-pointer text-[#2B4C3F] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                  {filteredEntries.length === 0 ? (
                    <div className="border-t border-[#ECE7DC] py-8 text-center">
                      <p className="font-serif text-base text-[#201E1B]">No matching entries</p>
                      <p className="mt-1 text-xs text-[#59534B]">
                        {hasActiveFilters
                          ? 'Try clearing your search or mood filter.'
                          : 'Write your first diary page to begin.'}
                      </p>
                    </div>
                  ) : (
                    <ul className="max-h-[300px] divide-y divide-[#ECE7DC] overflow-y-auto border-t border-[#ECE7DC]">
                      {filteredEntries.map((entry) => {
                        const isSelected = !isCreatingNew && selectedEntryId === entry.id;
                        const moodDef = MOOD_MAP[entry.mood];
                        const snippet = stripHtmlToText(entry.contentHtml);
                        const remCount = data.reminders.filter(
                          (r) => r.entryId === entry.id && !r.completed
                        ).length;

                        return (
                          <li key={entry.id}>
                            <button
                              type="button"
                              onClick={() => handleOpenEntry(entry.id)}
                              aria-current={isSelected ? 'true' : undefined}
                              className={`w-full cursor-pointer px-3 py-3 text-left transition-colors ${
                                isSelected
                                  ? 'bg-[#ECE7DC]/80'
                                  : 'hover:bg-[#F7F4ED]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#59534B]">
                                <span className="tabular-nums font-medium">
                                  {formatDisplayDate(entry.date)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span style={{ color: moodDef.inkColor }} className="inline-flex items-center gap-1">
                                  <span aria-hidden="true">{moodDef.symbol}</span>
                                  <span>{moodDef.label}</span>
                                </span>
                                {remCount > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-0.5 text-[#8F6220]">
                                      <CalendarPlus className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        {remCount} {remCount === 1 ? 'reminder' : 'reminders'}
                                      </span>
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="mt-1 truncate font-serif text-[1rem] font-medium text-[#201E1B]">
                                {entry.title}
                              </p>
                              {snippet && (
                                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#59534B]">
                                  {snippet}
                                </p>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="mt-5">
                  <MiniCalendar
                    year={calendarYear}
                    monthIndex={calendarMonth}
                    todayKey={todayKey}
                    selectedDate={journalDateFilter}
                    entryCountsByDate={entryCountsByDate}
                    reminderCountsByDate={reminderCountsByDate}
                    onShiftMonth={handleShiftCalendarMonth}
                    onSelectDate={(dateKey) => {
                      setJournalDateFilter((prev) => (prev === dateKey ? null : dateKey));
                      setCalendarSelectedDate(dateKey);
                      const matches = data.entries.filter((e) => e.date === dateKey);
                      if (matches.length > 0) {
                        setSelectedEntryId(matches[0].id);
                        setIsCreatingNew(false);
                        setIsEditingEntry(false);
                      }
                    }}
                    onClearDate={() => setJournalDateFilter(null)}
                  />
                </div>
              </aside>

              {/* Right column: Paper reading/writing sheet */}
              <div className="min-w-0">
                <EntrySheet
                  entry={selectedEntry}
                  isNew={isCreatingNew}
                  isEditing={isEditingEntry}
                  defaultDate={newEntryDefaultDate}
                  linkedReminders={linkedReminders}
                  onStartEdit={() => setIsEditingEntry(true)}
                  onCancelEdit={() => {
                    setIsEditingEntry(false);
                    if (isCreatingNew) {
                      setIsCreatingNew(false);
                      const first = filterEntries(data.entries, {})[0];
                      setSelectedEntryId(first?.id ?? null);
                    }
                  }}
                  onSaveEntry={handleSaveEntry}
                  onDeleteEntry={(entry) => setPendingDeleteEntry(entry)}
                  onAddReminder={handleAddReminder}
                  onToggleReminderComplete={handleToggleReminderComplete}
                  onDeleteReminder={handleDeleteReminder}
                  onExportReminderIcs={handleExportReminderIcs}
                  onCreateNewEntry={() => handleStartNewEntry(journalDateFilter ?? todayKey)}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === 'calendar' && (
          <CalendarView
            year={calendarYear}
            monthIndex={calendarMonth}
            todayKey={todayKey}
            selectedDate={calendarSelectedDate}
            entries={data.entries}
            reminders={data.reminders}
            onShiftMonth={handleShiftCalendarMonth}
            onJumpToday={handleJumpToday}
            onSelectDate={setCalendarSelectedDate}
            onOpenEntry={handleOpenEntry}
            onNewEntryForDate={(dateKey) => handleStartNewEntry(dateKey)}
            onAddReminderForDate={handleAddReminder}
            onToggleReminderComplete={handleToggleReminderComplete}
            onDeleteReminder={handleDeleteReminder}
            onExportReminderIcs={handleExportReminderIcs}
            onExportDateIcs={handleExportDateIcs}
          />
        )}

        {activeView === 'reminders' && (
          <RemindersView
            todayKey={todayKey}
            entries={data.entries}
            reminders={data.reminders}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onAddReminder={handleAddReminder}
            onToggleComplete={handleToggleReminderComplete}
            onSnoozeReminder={handleSnoozeReminder}
            onDeleteReminder={handleDeleteReminder}
            onExportReminderIcs={handleExportReminderIcs}
            onExportAllIcs={handleExportAllIcs}
            onOpenEntry={handleOpenEntry}
          />
        )}
      </main>

      <AlertsDrawer
        open={alertsDrawerOpen}
        alerts={data.alerts}
        notificationPermission={notificationPermission}
        onClose={() => setAlertsDrawerOpen(false)}
        onMarkRead={handleMarkAlertRead}
        onMarkAllRead={handleMarkAllAlertsRead}
        onOpenAlert={handleOpenAlert}
        onExportIcs={handleExportReminderIcsById}
        onRequestPermission={handleRequestNotificationPermission}
      />

      <BackupModal
        open={backupModalOpen}
        entryCount={data.entries.length}
        reminderCount={data.reminders.length}
        onClose={() => setBackupModalOpen(false)}
        onExportJson={handleExportJsonBackup}
        onRestoreData={handleRestoreData}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteEntry)}
        title="Delete this diary entry?"
        description={
          pendingDeleteEntry
            ? `“${pendingDeleteEntry.title}” will be removed permanently from this browser. Any linked reminders will remain on your calendar.`
            : ''
        }
        confirmLabel="Delete entry"
        destructive
        onConfirm={handleConfirmDeleteEntry}
        onCancel={() => setPendingDeleteEntry(null)}
      />

      <NotificationBanner
        toasts={liveToasts}
        onDismiss={(id) => setLiveToasts((prev) => prev.filter((t) => t.id !== id))}
        onViewAlert={handleOpenAlert}
        onExportIcs={handleExportReminderIcsById}
      />
    </div>
  );
}
