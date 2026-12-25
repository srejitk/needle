import type { Size, DayPhoto, ThreadEntry } from '../../db/types';
import {
  buildChapters,
  buildViewChapters,
  entryText,
  formatDateRange,
  formatMemoryMeta,
  formatShortDate,
  monthEnd,
  monthLabel,
  type ThreadItem,
} from '../thread';
import { sizeLabel } from '../sizes';

function entry(id: string, logDate: string, over: Partial<ThreadEntry> = {}): ThreadEntry {
  return {
    id,
    effortId: `e-${id}`,
    logDate,
    size: 'small',
    note: null,
    createdAt: `${logDate}T08:00:00.000Z`,
    areaId: 'health',
    areaName: 'Health',
    areaColor: '#86A08A',
    fullText: 'Full thing',
    smallText: 'Small thing',
    smallestText: 'Smallest thing',
    ...over,
  };
}

function keys(items: ThreadItem[]): string[] {
  return items.map(i => i.key);
}

const TODAY = '2026-10-20';

describe('buildChapters', () => {
  it('shows the empty state when there is no history at all', () => {
    const items = buildChapters([], TODAY, null, false);
    expect(items).toEqual([
      { kind: 'chapter', key: 'day:2026-10-20', title: 'Today', date: '20 October', day: '2026-10-20' },
      { kind: 'empty', key: 'empty' },
    ]);
  });

  it('shows a calm open line when today is empty but there is history', () => {
    const items = buildChapters([entry('a', '2026-10-19')], TODAY, '2026-10-19', true);
    expect(items[0]).toMatchObject({ kind: 'chapter', title: 'Today' });
    expect(items[1]).toEqual({ kind: 'stillOpen', key: 'still-open' });
    expect(items[2]).toMatchObject({ kind: 'chapter', title: 'Yesterday', date: '19 October' });
    expect(items[3]).toMatchObject({ kind: 'entry', key: 'entry:a' });
  });

  it('a day with only words is not a quiet day, and its words come before its entries', () => {
    const notes = { '2026-10-18': 'Rain all day.', '2026-10-17': 'Moved house.' };
    const items = buildChapters([entry('a', '2026-10-17')], TODAY, '2026-10-17', true, false, { notes, dayPhotos: {} });
    expect(keys(items)).toEqual([
      'day:2026-10-20', 'still-open', 'quiet:2026-10-19',
      'day:2026-10-18', 'note:2026-10-18',
      'day:2026-10-17', 'note:2026-10-17', 'entry:a',
    ]);
    const photo = { id: 'p1', logDate: '2026-10-18' } as DayPhoto;
    const pictured = buildViewChapters([], TODAY, { notes: {}, dayPhotos: { '2026-10-18': [photo] } });
    expect(pictured[1]).toMatchObject({ kind: 'note', day: '2026-10-18', text: '', photos: [photo] });
    expect(keys(buildViewChapters([entry('a', '2026-10-17')], TODAY, { notes, dayPhotos: {} })).slice(0, 3)).toEqual([
      'day:2026-10-18', 'note:2026-10-18', 'day:2026-10-17',
    ]);
  });

  it('puts today first with its entries', () => {
    const items = buildChapters([entry('a', TODAY)], TODAY, TODAY, false);
    expect(keys(items)).toEqual(['day:2026-10-20', 'entry:a']);
  });

  it('uses the weekday name for older days', () => {
    const items = buildChapters([entry('a', '2026-10-18')], TODAY, '2026-10-18', true);
    const chapter = items.find(i => i.kind === 'chapter' && i.key === 'day:2026-10-18');
    expect(chapter).toMatchObject({ title: 'Sunday', date: '18 October' });
  });

  it('fills a single gap day with a quiet day chapter', () => {
    const items = buildChapters([entry('a', '2026-10-19'), entry('b', '2026-10-17')], TODAY, '2026-10-17', true);
    const quiet = items.find(i => i.kind === 'chapter' && i.quiet);
    expect(quiet).toEqual({
      kind: 'chapter',
      key: 'quiet:2026-10-18',
      day: '2026-10-18',
      title: 'Sunday',
      date: '18 October',
      quiet: 'one',
    });
  });

  it('collapses a run of quiet days into one chapter with a range', () => {
    const items = buildChapters([entry('a', '2026-10-22'), entry('b', '2026-10-18')], '2026-10-23', '2026-10-18', true);
    const quiet = items.filter(i => i.kind === 'chapter' && i.quiet);
    expect(quiet).toEqual([
      { kind: 'chapter', key: 'quiet:2026-10-19', title: 'Quiet days', date: '19 – 21 October', day: '2026-10-21', quiet: 'many' },
    ]);
  });

  it('orders chapters newest first around quiet runs', () => {
    const items = buildChapters(
      [entry('a', '2026-10-19'), entry('b', '2026-10-15')],
      TODAY,
      '2026-10-15',
      true,
    );
    expect(keys(items)).toEqual([
      'day:2026-10-20',
      'still-open',
      'day:2026-10-19',
      'entry:a',
      'quiet:2026-10-16',
      'day:2026-10-15',
      'entry:b',
    ]);
  });

  it('does not invent quiet days older than the oldest loaded day', () => {
    const items = buildChapters([entry('a', '2026-10-10')], TODAY, '2026-10-10', true);
    const last = items[items.length - 1];
    expect(last).toMatchObject({ kind: 'entry', key: 'entry:a' });
    expect(keys(items).filter(k => k.startsWith('quiet:'))).toEqual(['quiet:2026-10-11']);
  });

  it('falls back to the oldest entry when no oldest date is given', () => {
    const items = buildChapters([entry('a', '2026-10-18')], TODAY, null, true);
    expect(keys(items)).toContain('quiet:2026-10-19');
    expect(keys(items)).toContain('entry:a');
  });

  it('also fills quiet days between today and the latest entry', () => {
    const items = buildChapters([entry('a', '2026-10-17')], TODAY, '2026-10-17', true);
    expect(items.find(i => i.key === 'quiet:2026-10-18')).toMatchObject({ quiet: 'many', date: '18 – 19 October' });
  });

  it('labels a quiet yesterday as Yesterday', () => {
    const items = buildChapters([entry('a', '2026-10-18')], TODAY, '2026-10-18', true);
    expect(items.find(i => i.key === 'quiet:2026-10-19')).toMatchObject({ title: 'Yesterday', quiet: 'one' });
  });

  it('orders entries within a day chronologically', () => {
    const items = buildChapters(
      [
        entry('late', '2026-10-19', { createdAt: '2026-10-19T19:00:00.000Z' }),
        entry('early', '2026-10-19', { createdAt: '2026-10-19T07:30:00.000Z' }),
        entry('mid', '2026-10-19', { createdAt: '2026-10-19T12:00:00.000Z' }),
      ],
      TODAY,
      '2026-10-19',
      true,
    );
    expect(keys(items).filter(k => k.startsWith('entry:'))).toEqual(['entry:early', 'entry:mid', 'entry:late']);
  });

  it('adds the year to dates outside the current year', () => {
    const items = buildChapters([entry('a', '2025-12-30')], '2026-01-02', '2025-12-30', true);
    const chapter = items.find(i => i.key === 'day:2025-12-30');
    expect(chapter).toMatchObject({ date: '30 December 2025' });
    expect(items.find(i => i.key === 'quiet:2025-12-31')).toMatchObject({
      title: 'Quiet days',
      date: '31 December 2025 – 1 January 2026',
    });
  });
});

describe('entryText', () => {
  it('prefers the note', () => {
    expect(entryText(entry('a', TODAY, { note: '  Cubbon Park.  ' }))).toBe('Cubbon Park.');
  });

  it.each<[Size, string]>([
    ['full', 'Full thing'],
    ['small', 'Small thing'],
    ['smallest', 'Smallest thing'],
  ])('falls back to the %s text', (size, text) => {
    expect(entryText(entry('a', TODAY, { size }))).toBe(text);
  });

  it('treats a blank note as no note', () => {
    expect(entryText(entry('a', TODAY, { note: '   ' }))).toBe('Small thing');
  });
});

describe('date formatting', () => {
  it('formats short dates with and without the year', () => {
    expect(formatShortDate('2026-10-18', TODAY)).toBe('18 October');
    expect(formatShortDate('2025-10-18', TODAY)).toBe('18 October 2025');
  });

  it('formats ranges within a month and across months', () => {
    expect(formatDateRange('2026-10-19', '2026-10-21', TODAY)).toBe('19 – 21 October');
    expect(formatDateRange('2026-09-30', '2026-10-02', TODAY)).toBe('30 September – 2 October');
    expect(formatDateRange('2025-09-30', '2025-10-02', TODAY)).toBe('30 September – 2 October 2025');
  });

  it('labels sizes', () => {
    expect(sizeLabel('full')).toBe('Good day');
    expect(sizeLabel('small')).toBe('Ordinary day');
    expect(sizeLabel('smallest')).toBe('Lowest day');
  });

  it('builds the memory meta line from local time', () => {
    const local = new Date(2026, 9, 18, 7, 30).toISOString();
    const e = entry('a', '2026-10-18', { createdAt: local, size: 'full' });
    expect(formatMemoryMeta(e, TODAY)).toBe('Sunday, 18 October · 07:30 · Good day');
    expect(formatMemoryMeta(e, TODAY, false)).toBe('Sunday, 18 October · 7:30 am · Good day');
    expect(formatMemoryMeta({ ...e, logDate: '2025-10-18' }, TODAY)).toContain('2025');
  });
});

describe('a check-in added on a later day', () => {
  it('has no time, because it would be the time of typing', () => {
    const typed = new Date(2026, 9, 19, 21, 30).toISOString();
    expect(formatMemoryMeta(entry('a', '2026-10-18', { createdAt: typed }), TODAY)).toBe(
      'Sunday, 18 October · Ordinary day',
    );
  });

  it('keeps the time of one made after midnight, before the day ended', () => {
    const late = new Date(2026, 9, 19, 0, 30).toISOString();
    expect(formatMemoryMeta(entry('a', '2026-10-18', { createdAt: late }), TODAY)).toContain('00:30');
  });
});

describe('today, let be', () => {
  it('reads as a quiet day, not as still open', () => {
    const items = buildChapters([entry('a', '2026-10-19')], TODAY, '2026-10-19', true, true);
    expect(items[0]).toMatchObject({ kind: 'chapter', title: 'Today', quiet: 'one' });
    expect(items.some(i => i.kind === 'stillOpen')).toBe(false);
  });

  it('changes nothing once something moved', () => {
    const items = buildChapters([entry('a', TODAY)], TODAY, TODAY, true, true);
    expect(items[0]).not.toHaveProperty('quiet');
  });
});

describe('a narrower view', () => {
  it('shows only days with something on them, and says nothing of today', () => {
    const items = buildViewChapters([entry('b', '2026-10-15'), entry('a', '2026-10-01')], TODAY);
    expect(keys(items)).toEqual(['day:2026-10-15', 'entry:b', 'day:2026-10-01', 'entry:a']);
  });

  it('names months and finds where they end', () => {
    expect(monthEnd('2026-09')).toBe('2026-10-01');
    expect(monthEnd('2026-12')).toBe('2027-01-01');
    expect(monthLabel('2026-09', TODAY)).toBe('September');
    expect(monthLabel('2025-09', TODAY)).toBe('September 2025');
  });
});
