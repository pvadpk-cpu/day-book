export type MoodId = 'calm' | 'grateful' | 'reflective' | 'inspired' | 'focused' | 'weary';

export interface MoodDefinition {
  id: MoodId;
  label: string;
  symbol: string;
  inkColor: string;
}

export const MOODS: MoodDefinition[] = [
  { id: 'calm', label: 'Calm', symbol: '○', inkColor: '#2B4C3F' },
  { id: 'grateful', label: 'Grateful', symbol: '◇', inkColor: '#6D5C2B' },
  { id: 'reflective', label: 'Reflective', symbol: '◐', inkColor: '#4A5268' },
  { id: 'inspired', label: 'Inspired', symbol: '△', inkColor: '#8F6220' },
  { id: 'focused', label: 'Focused', symbol: '□', inkColor: '#364A42' },
  { id: 'weary', label: 'Weary', symbol: '▽', inkColor: '#8B2D36' },
];

export const MOOD_MAP: Record<MoodId, MoodDefinition> = MOODS.reduce(
  (acc, mood) => {
    acc[mood.id] = mood;
    return acc;
  },
  {} as Record<MoodId, MoodDefinition>
);

export interface DiaryEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  mood: MoodId;
  contentHtml: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Reminder {
  id: string;
  entryId: string | null;
  title: string;
  note: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24-hour)
  completed: boolean;
  notifiedAt: string | null; // ISO when alert was triggered
  createdAt: string; // ISO string
}

export interface AlertItem {
  id: string;
  reminderId: string;
  entryId: string | null;
  title: string;
  message: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  triggeredAt: string; // ISO string
  read: boolean;
}

export interface AppData {
  version: number;
  entries: DiaryEntry[];
  reminders: Reminder[];
  alerts: AlertItem[];
}

export type AppView = 'journal' | 'calendar' | 'reminders';
