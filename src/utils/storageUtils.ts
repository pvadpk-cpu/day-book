import {
  MOODS,
  type AlertItem,
  type AppData,
  type DiaryEntry,
  type MoodId,
  type Reminder,
} from '../types';
import { combineDateAndTime, isValidDateKey, isValidTimeString } from './dateUtils';
import { sanitizeRichHtml, stripHtmlToText } from './richTextUtils';

export const STORAGE_KEY = 'daybook_app_data_v1';
export const BACKUP_VERSION = 1;

const VALID_MOOD_IDS = new Set<MoodId>(MOODS.map((m) => m.id));

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export interface EntryFilterOptions {
  query?: string;
  mood?: MoodId | 'all';
  dateKey?: string | null;
}

export function filterEntries(entries: DiaryEntry[], options: EntryFilterOptions): DiaryEntry[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  const moodFilter = options.mood ?? 'all';
  const dateFilter = options.dateKey ?? null;

  return entries
    .filter((entry) => {
      if (dateFilter && entry.date !== dateFilter) return false;
      if (moodFilter !== 'all' && entry.mood !== moodFilter) return false;
      if (!normalizedQuery) return true;
      const bodyText = stripHtmlToText(entry.contentHtml).toLowerCase();
      return (
        entry.title.toLowerCase().includes(normalizedQuery) ||
        bodyText.includes(normalizedQuery) ||
        entry.mood.toLowerCase().includes(normalizedQuery) ||
        entry.date.includes(normalizedQuery)
      );
    })
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function getDueReminders(reminders: Reminder[], nowMs: number): Reminder[] {
  return reminders.filter((reminder) => {
    if (reminder.completed || reminder.notifiedAt) return false;
    if (!isValidDateKey(reminder.date) || !isValidTimeString(reminder.time)) return false;
    const dueMs = combineDateAndTime(reminder.date, reminder.time).getTime();
    return dueMs <= nowMs;
  });
}

export function createBackupPayload(data: AppData, exportedAt = new Date().toISOString()): string {
  return JSON.stringify(
    {
      app: 'Daybook',
      version: BACKUP_VERSION,
      exportedAt,
      entries: data.entries,
      reminders: data.reminders,
      alerts: data.alerts,
    },
    null,
    2
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeEntry(raw: unknown): DiaryEntry | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string') return null;
  if (typeof raw.date !== 'string' || !isValidDateKey(raw.date)) return null;
  const mood: MoodId =
    typeof raw.mood === 'string' && VALID_MOOD_IDS.has(raw.mood as MoodId)
      ? (raw.mood as MoodId)
      : 'calm';
  const contentHtml = typeof raw.contentHtml === 'string' ? sanitizeRichHtml(raw.contentHtml) : '';
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString();
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt;

  return {
    id: raw.id,
    title: raw.title.trim() || 'Untitled Entry',
    date: raw.date,
    mood,
    contentHtml,
    createdAt,
    updatedAt,
  };
}

function normalizeReminder(raw: unknown): Reminder | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (typeof raw.date !== 'string' || !isValidDateKey(raw.date)) return null;
  const time = typeof raw.time === 'string' && isValidTimeString(raw.time) ? raw.time : '09:00';
  return {
    id: raw.id,
    entryId: typeof raw.entryId === 'string' && raw.entryId.trim() ? raw.entryId : null,
    title: raw.title.trim(),
    note: typeof raw.note === 'string' ? raw.note : '',
    date: raw.date,
    time,
    completed: Boolean(raw.completed),
    notifiedAt: typeof raw.notifiedAt === 'string' ? raw.notifiedAt : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

function normalizeAlert(raw: unknown): AlertItem | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.reminderId !== 'string' || !raw.reminderId.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (typeof raw.date !== 'string' || !isValidDateKey(raw.date)) return null;
  return {
    id: raw.id,
    reminderId: raw.reminderId,
    entryId: typeof raw.entryId === 'string' && raw.entryId.trim() ? raw.entryId : null,
    title: raw.title.trim(),
    message: typeof raw.message === 'string' ? raw.message : '',
    date: raw.date,
    time: typeof raw.time === 'string' && isValidTimeString(raw.time) ? raw.time : '09:00',
    triggeredAt: typeof raw.triggeredAt === 'string' ? raw.triggeredAt : new Date().toISOString(),
    read: Boolean(raw.read),
  };
}

export type BackupParseResult =
  | { ok: true; data: AppData }
  | { ok: false; error: string };

export function parseAndValidateBackup(rawJson: string): BackupParseResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'The backup file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please choose a valid Daybook backup.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup format must be a JSON object.' };
  }

  if (!Array.isArray(parsed.entries) || !Array.isArray(parsed.reminders)) {
    return { ok: false, error: 'Backup is missing required "entries" or "reminders" lists.' };
  }

  const entries = parsed.entries.map(normalizeEntry).filter((item): item is DiaryEntry => item !== null);
  const reminders = parsed.reminders
    .map(normalizeReminder)
    .filter((item): item is Reminder => item !== null);
  const alerts = Array.isArray(parsed.alerts)
    ? parsed.alerts.map(normalizeAlert).filter((item): item is AlertItem => item !== null)
    : [];

  if (parsed.entries.length > 0 && entries.length === 0) {
    return { ok: false, error: 'None of the diary entries in this backup could be read.' };
  }

  return {
    ok: true,
    data: {
      version: BACKUP_VERSION,
      entries,
      reminders,
      alerts,
    },
  };
}

export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const entryMap = new Map<string, DiaryEntry>();
  for (const item of current.entries) entryMap.set(item.id, item);
  for (const item of incoming.entries) {
    const existing = entryMap.get(item.id);
    if (!existing || item.updatedAt >= existing.updatedAt) {
      entryMap.set(item.id, item);
    }
  }

  const reminderMap = new Map<string, Reminder>();
  for (const item of current.reminders) reminderMap.set(item.id, item);
  for (const item of incoming.reminders) reminderMap.set(item.id, item);

  const alertMap = new Map<string, AlertItem>();
  for (const item of current.alerts) alertMap.set(item.id, item);
  for (const item of incoming.alerts) alertMap.set(item.id, item);

  return {
    version: BACKUP_VERSION,
    entries: Array.from(entryMap.values()),
    reminders: Array.from(reminderMap.values()),
    alerts: Array.from(alertMap.values()),
  };
}

export function loadAppData(fallback: AppData): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const result = parseAndValidateBackup(raw);
    if (!result.ok) return fallback;
    return result.data;
  } catch {
    return fallback;
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or privacy mode fallback: keep state in memory without crashing.
  }
}

export function downloadJsonFile(content: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.json') ? filename : `${filename}.json`;
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
