import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDisplayDate,
  formatTime12h,
  getMonthGrid,
  getOnThisDayMatches,
  isValidDateKey,
  isValidTimeString,
  shiftMonth,
} from './dateUtils';
import { countWords, plainTextToHtml, sanitizeRichHtml, stripHtmlToText } from './richTextUtils';
import { buildIcsCalendar, escapeIcsText, formatIcsLocalDateTime } from './icsUtils';
import {
  createBackupPayload,
  filterEntries,
  getDueReminders,
  mergeAppData,
  parseAndValidateBackup,
} from './storageUtils';
import type { AppData, DiaryEntry, Reminder } from '../types';

test('dateUtils validates keys, shifts months, and builds accurate monthly grids', () => {
  assert.equal(isValidDateKey('2026-12-27'), true);
  assert.equal(isValidDateKey('2026-02-30'), false);
  assert.equal(isValidTimeString('09:30'), true);
  assert.equal(isValidTimeString('24:00'), false);
  assert.equal(formatDisplayDate('2026-12-27'), 'Dec 27, 2026');
  assert.equal(formatTime12h('00:15'), '12:15 AM');
  assert.equal(formatTime12h('15:05'), '3:05 PM');

  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, monthIndex: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, monthIndex: 11 });

  const grid = getMonthGrid(2026, 11, '2026-12-27');
  assert.equal(grid.length, 35);
  assert.equal(grid.filter((c) => c.isCurrentMonth).length, 31);
  assert.equal(grid.filter((c) => c.isToday).length, 1);
  assert.equal(grid.find((c) => c.isToday)?.dateKey, '2026-12-27');
});

test('getOnThisDayMatches returns prior years entries sharing month and day', () => {
  const entries: DiaryEntry[] = [
    {
      id: '1',
      title: 'Today',
      date: '2026-12-27',
      mood: 'calm',
      contentHtml: '<p>Now</p>',
      createdAt: '2026-12-27T00:00:00Z',
      updatedAt: '2026-12-27T00:00:00Z',
    },
    {
      id: '2',
      title: 'Last Year',
      date: '2025-12-27',
      mood: 'grateful',
      contentHtml: '<p>Then</p>',
      createdAt: '2025-12-27T00:00:00Z',
      updatedAt: '2025-12-27T00:00:00Z',
    },
    {
      id: '3',
      title: 'Two Years Ago',
      date: '2024-12-27',
      mood: 'reflective',
      contentHtml: '<p>Earlier</p>',
      createdAt: '2024-12-27T00:00:00Z',
      updatedAt: '2024-12-27T00:00:00Z',
    },
    {
      id: '4',
      title: 'Other Day',
      date: '2025-12-26',
      mood: 'calm',
      contentHtml: '<p>No</p>',
      createdAt: '2025-12-26T00:00:00Z',
      updatedAt: '2025-12-26T00:00:00Z',
    },
  ];

  const matches = getOnThisDayMatches(entries, '2026-12-27');
  assert.deepEqual(
    matches.map((m) => m.id),
    ['2', '3']
  );
});

test('richTextUtils sanitizes unsafe markup and extracts text/word counts', () => {
  const dirty =
    '<p onclick="alert(1)">Hello <strong>world</strong></p><script>evil()</script><iframe src="x"></iframe><blockquote style="color:red">Note</blockquote><a href="javascript:bad()">link</a>';
  const clean = sanitizeRichHtml(dirty);
  assert.equal(clean, '<p>Hello <strong>world</strong></p><blockquote>Note</blockquote>link');
  assert.equal(stripHtmlToText(clean), 'Hello world Note link');
  assert.equal(countWords(clean), 4);
  assert.equal(plainTextToHtml('Line 1\nLine 2\n\nPara 2'), '<p>Line 1<br>Line 2</p><p>Para 2</p>');
});

test('icsUtils escapes special characters and produces RFC 5545 VCALENDAR with VALARM', () => {
  assert.equal(escapeIcsText('Tea, biscuits; warm\nnow'), 'Tea\\, biscuits\\; warm\\nnow');
  assert.equal(formatIcsLocalDateTime('2026-12-28', '09:45'), '20261228T094500');

  const reminder: Reminder = {
    id: 'rem_test_1',
    entryId: 'ent_1',
    title: 'Call Sam; bring notebook, keys',
    note: 'Morning walk\nnear park',
    date: '2026-12-28',
    time: '09:45',
    completed: false,
    notifiedAt: null,
    createdAt: '2026-12-27T00:00:00Z',
  };

  const entry: DiaryEntry = {
    id: 'ent_1',
    title: 'Sunday tea',
    date: '2026-12-27',
    mood: 'calm',
    contentHtml: '<p>Quiet afternoon.</p>',
    createdAt: '2026-12-27T00:00:00Z',
    updatedAt: '2026-12-27T00:00:00Z',
  };

  const ics = buildIcsCalendar([reminder], { ent_1: entry }, 'Daybook Test', new Date('2026-12-27T10:00:00Z'));
  assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('BEGIN:VEVENT\r\n'));
  assert.ok(ics.includes('DTSTART:20261228T094500\r\n'));
  assert.ok(ics.includes('DTEND:20261228T101500\r\n'));
  assert.ok(ics.includes('SUMMARY:Call Sam\\; bring notebook\\, keys\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\n'));
  assert.ok(ics.includes('TRIGGER:-PT0M\r\n'));
  assert.ok(ics.includes('END:VCALENDAR\r\n'));
});

test('storageUtils filters entries, detects due reminders, validates and merges backups', () => {
  const sampleData: AppData = {
    version: 1,
    entries: [
      {
        id: 'e1',
        title: 'Pine forest walk',
        date: '2026-12-25',
        mood: 'calm',
        contentHtml: '<p>Smelled cedar and rain.</p>',
        createdAt: '2026-12-25T08:00:00Z',
        updatedAt: '2026-12-25T08:00:00Z',
      },
      {
        id: 'e2',
        title: 'Bakery stop',
        date: '2026-12-26',
        mood: 'grateful',
        contentHtml: '<p>Warm sourdough bread.</p>',
        createdAt: '2026-12-26T08:00:00Z',
        updatedAt: '2026-12-26T08:00:00Z',
      },
    ],
    reminders: [
      {
        id: 'r1',
        entryId: 'e1',
        title: 'Due reminder',
        note: '',
        date: '2026-12-27',
        time: '08:00',
        completed: false,
        notifiedAt: null,
        createdAt: '2026-12-26T08:00:00Z',
      },
      {
        id: 'r2',
        entryId: null,
        title: 'Future reminder',
        note: '',
        date: '2026-12-29',
        time: '18:00',
        completed: false,
        notifiedAt: null,
        createdAt: '2026-12-26T08:00:00Z',
      },
    ],
    alerts: [],
  };

  assert.deepEqual(
    filterEntries(sampleData.entries, { query: 'sourdough' }).map((e) => e.id),
    ['e2']
  );
  assert.deepEqual(
    filterEntries(sampleData.entries, { mood: 'calm' }).map((e) => e.id),
    ['e1']
  );
  assert.deepEqual(
    filterEntries(sampleData.entries, { dateKey: '2026-12-25' }).map((e) => e.id),
    ['e1']
  );

  const nowMs = new Date(2026, 11, 27, 9, 0, 0).getTime();
  assert.deepEqual(
    getDueReminders(sampleData.reminders, nowMs).map((r) => r.id),
    ['r1']
  );

  const json = createBackupPayload(sampleData, '2026-12-27T10:00:00Z');
  const parsed = parseAndValidateBackup(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.entries.length, 2);
    assert.equal(parsed.data.reminders.length, 2);
  }

  const invalid = parseAndValidateBackup('{not json');
  assert.equal(invalid.ok, false);

  const merged = mergeAppData(sampleData, {
    version: 1,
    entries: [
      {
        id: 'e1',
        title: 'Pine forest walk (edited)',
        date: '2026-12-25',
        mood: 'calm',
        contentHtml: '<p>Updated note.</p>',
        createdAt: '2026-12-25T08:00:00Z',
        updatedAt: '2026-12-27T09:00:00Z',
      },
      {
        id: 'e3',
        title: 'Evening tea',
        date: '2026-12-27',
        mood: 'focused',
        contentHtml: '<p>Green tea.</p>',
        createdAt: '2026-12-27T09:00:00Z',
        updatedAt: '2026-12-27T09:00:00Z',
      },
    ],
    reminders: [],
    alerts: [],
  });

  assert.equal(merged.entries.length, 3);
  assert.equal(merged.entries.find((e) => e.id === 'e1')?.title, 'Pine forest walk (edited)');
});
