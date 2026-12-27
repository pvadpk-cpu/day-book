import type { AppData } from '../types';
import { addDaysToDateKey, toDateKey } from './dateUtils';
import { BACKUP_VERSION } from './storageUtils';

export function buildSeedData(today = new Date()): AppData {
  const todayKey = toDateKey(today);
  const twoDaysAgo = addDaysToDateKey(todayKey, -2);
  const fiveDaysAgo = addDaysToDateKey(todayKey, -5);
  const nineDaysAgo = addDaysToDateKey(todayKey, -9);
  const tomorrow = addDaysToDateKey(todayKey, 1);
  const nextWeek = addDaysToDateKey(todayKey, 4);

  const lastYearDate = `${today.getFullYear() - 1}${todayKey.slice(4)}`;
  const nowIso = today.toISOString();

  return {
    version: BACKUP_VERSION,
    entries: [
      {
        id: 'entry_seed_today',
        title: 'Quiet coffee before the year turns',
        date: todayKey,
        mood: 'calm',
        contentHtml:
          '<p>Woke up early while the street was still pale blue. Made a slow pour-over and sat beside the window with this notebook instead of reaching for my phone.</p><blockquote>Slow mornings always feel twice as long, in the best way.</blockquote><h3>Small notes to keep</h3><ul><li>Finish sorting printed photos into the linen box.</li><li>Call Maya before dinner to confirm the January walk.</li><li>Start the next notebook with a handwritten reading list.</li></ul>',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'entry_seed_2days',
        title: 'Long walk along the cedar trail',
        date: twoDaysAgo,
        mood: 'grateful',
        contentHtml:
          '<p>The air smelled like wet pine and cold stone. Spent ninety minutes walking without headphones and noticed how much easier it was to remember tiny details from the week.</p><p>Stopped by the corner bakery on the way home for a loaf of rye bread that was still warm through the paper bag.</p>',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'entry_seed_5days',
        title: 'Winter solstice lantern notes',
        date: fiveDaysAgo,
        mood: 'reflective',
        contentHtml:
          '<p>Lit two beeswax candles at dusk and jotted down the <strong>three habits</strong> that actually made this year lighter:</p><ol><li>Writing a single honest paragraph before sleep.</li><li>Saying no to hurried Sunday errands.</li><li>Keeping a paper calendar on the kitchen shelf.</li></ol><p>Tomorrow starts inching back toward longer light.</p>',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'entry_seed_9days',
        title: 'Sketching the sunlit reading nook',
        date: nineDaysAgo,
        mood: 'inspired',
        contentHtml:
          '<p>Moved the oak armchair ten inches closer to the east window. The afternoon light now lands straight across the bookshelf at half past two.</p><p>Picked up a slim bottle of dark pine fountain pen ink—it dries slightly muted on cotton rag paper and feels timeless.</p>',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'entry_seed_onthisday',
        title: 'Letters for the coming year',
        date: lastYearDate,
        mood: 'grateful',
        contentHtml:
          '<p>Sealed three short notes to myself inside a kraft envelope: what mattered this season, what I want to leave behind, and one simple place I hope to visit again.</p><p><em>Reminder to future me:</em> keep mornings unhurried.</p>',
        createdAt: `${today.getFullYear() - 1}-12-27T08:00:00.000Z`,
        updatedAt: `${today.getFullYear() - 1}-12-27T08:00:00.000Z`,
      },
    ],
    reminders: [
      {
        id: 'rem_seed_due',
        entryId: 'entry_seed_today',
        title: 'Review year-end notebook notes',
        note: 'Re-read last December’s sealed letter and jot three intentions for January.',
        date: todayKey,
        time: '08:00',
        completed: false,
        notifiedAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: 'rem_seed_tomorrow',
        entryId: 'entry_seed_2days',
        title: 'Pick up photo prints from the lab',
        note: 'Bring the linen envelope for the winter roll.',
        date: tomorrow,
        time: '11:30',
        completed: false,
        notifiedAt: null,
        createdAt: nowIso,
      },
      {
        id: 'rem_seed_nextweek',
        entryId: null,
        title: 'New Year morning page & tea',
        note: 'Open the fresh diary volume before noon.',
        date: nextWeek,
        time: '09:00',
        completed: false,
        notifiedAt: null,
        createdAt: nowIso,
      },
    ],
    alerts: [
      {
        id: 'alert_seed_due',
        reminderId: 'rem_seed_due',
        entryId: 'entry_seed_today',
        title: 'Review year-end notebook notes',
        message: 'Re-read last December’s sealed letter and jot three intentions for January.',
        date: todayKey,
        time: '08:00',
        triggeredAt: nowIso,
        read: false,
      },
    ],
  };
}
