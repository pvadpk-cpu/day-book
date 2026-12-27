import type { DiaryEntry, Reminder } from '../types';
import { pad2 } from './dateUtils';
import { stripHtmlToText } from './richTextUtils';

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

export function formatIcsLocalDateTime(dateKey: string, time: string): string {
  const [y, m, d] = dateKey.split('-');
  const [hh, mm] = (time || '09:00').split(':');
  return `${y}${m}${d}T${pad2(Number(hh))}${pad2(Number(mm))}00`;
}

function addMinutesToLocalDateTime(dateKey: string, time: string, minutesToAdd: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (time || '09:00').split(':').map(Number);
  const date = new Date(y, m - 1, d, hh, mm + minutesToAdd, 0);
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(date.getHours())}${pad2(date.getMinutes())}00`;
}

function foldIcsLine(line: string): string {
  const limit = 74;
  if (line.length <= limit) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkSize = cursor === 0 ? limit : limit - 1;
    parts.push((cursor === 0 ? '' : ' ') + line.slice(cursor, cursor + chunkSize));
    cursor += chunkSize;
  }
  return parts.join('\r\n');
}

export interface IcsEventInput {
  reminder: Reminder;
  linkedEntry?: DiaryEntry | null;
  now?: Date;
}

export function buildIcsEventLines({ reminder, linkedEntry, now = new Date() }: IcsEventInput): string[] {
  const uid = `${reminder.id.replace(/[^a-zA-Z0-9._-]/g, '')}@daybook.local`;
  const dtStamp = formatUtcStamp(now);
  const dtStart = formatIcsLocalDateTime(reminder.date, reminder.time);
  const dtEnd = addMinutesToLocalDateTime(reminder.date, reminder.time, 30);

  const descriptionParts: string[] = [];
  if (reminder.note.trim()) {
    descriptionParts.push(reminder.note.trim());
  }
  if (linkedEntry) {
    const excerpt = stripHtmlToText(linkedEntry.contentHtml).slice(0, 220);
    descriptionParts.push(`Diary entry: ${linkedEntry.title}${excerpt ? ` — ${excerpt}` : ''}`);
  }
  if (descriptionParts.length === 0) {
    descriptionParts.push('Scheduled reminder from Daybook.');
  }

  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(reminder.title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n'))}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(reminder.title)}`,
    'TRIGGER:-PT0M',
    'END:VALARM',
    'END:VEVENT',
  ];

  return lines.map(foldIcsLine);
}

export function buildIcsCalendar(
  reminders: Reminder[],
  entriesById: Record<string, DiaryEntry | undefined>,
  calendarName = 'Daybook Reminders',
  now = new Date()
): string {
  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Daybook//Personal Diary & Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(calendarName)}`),
  ];

  const events = reminders.flatMap((reminder) =>
    buildIcsEventLines({
      reminder,
      linkedEntry: reminder.entryId ? entriesById[reminder.entryId] : null,
      now,
    })
  );

  return [...header, ...events, 'END:VCALENDAR', ''].join('\r\n');
}

export function downloadIcsFile(content: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.ics') ? filename : `${filename}.ics`;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildSlugFilename(prefix: string, title: string, dateKey: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return `${prefix}-${dateKey}${slug ? `-${slug}` : ''}.ics`;
}
