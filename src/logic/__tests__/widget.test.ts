import type { Area, AreaId, Effort } from '../../db/types';
import { fitWidget, widgetView } from '../widget';

const areas = (['health', 'work', 'love', 'money'] as const).map((id, sort) => ({
  id, name: id[0].toUpperCase() + id.slice(1), color: '', glyph: '', sort,
})) as Area[];
const effort = (areaId: AreaId, defaultTime: string): Effort => ({
  id: areaId, areaId, fullText: 'Full', smallText: 'Walk for 20 minutes', smallestText: '10 push-ups',
  defaultTime, intent: null, createdAt: '', archivedAt: null,
});
const base = {
  areas, efforts: [effort('work', '10:00'), effort('health', '07:00')], todaysCheckins: [], nowMinutes: 8 * 60,
  hasAnyCheckinBeforeToday: true, yesterdayMoved: 1, letBeDate: null, today: '2026-12-26',
  onboarded: true, theme: 'system' as const,
};

describe('widgetView', () => {
  it('shows the effort Now shows, in its shortest words and in the same sentence', () => {
    expect(widgetView(base)).toEqual({
      area: { id: 'health', name: 'Health' },
      effortId: 'health',
      text: '10 push-ups',
      longText: '10 push-ups — or walk for 20 minutes, if you have the time.',
      marks: [
        { id: 'health', mark: 'active' },
        { id: 'work', mark: 'idle' },
        { id: 'love', mark: 'unset' },
        { id: 'money', mark: 'unset' },
      ],
      theme: 'system',
    });
  });

  it.each([
    ['not set up', { onboarded: false }, 'Needle is ready when you are.'],
    ['no efforts', { efforts: [] }, 'Nothing to move yet.'],
    ['all moved', { todaysCheckins: [{ effortId: 'health' }, { effortId: 'work' }] }, 'Both moved today.'],
    ['let be', { letBeDate: '2026-12-26' }, "Today was quiet. That's allowed."],
  ])('%s: opens Needle, with nothing to check in', (_, patch, text) => {
    expect(widgetView({ ...base, ...patch })).toMatchObject({ area: null, effortId: null, text });
  });

  it('late in the evening it names only the small one', () => {
    const view = widgetView({ ...base, nowMinutes: 22 * 60 });
    expect(view.longText).toBe('10 push-ups');
  });
});

describe('fitWidget', () => {
  const view = widgetView(base);
  it('uses the whole sentence when there is room', () => {
    expect(fitWidget(view, { width: 340, height: 180, fontScale: 1 })).toMatchObject({ text: view.longText, showMarks: true });
  });
  it('falls back to the short wording, never to a cut sentence', () => {
    expect(fitWidget(view, { width: 180, height: 110, fontScale: 1 }).text).toBe(view.text);
    expect(fitWidget(view, { width: 340, height: 110, fontScale: 2 }).text).toBe(view.text);
  });
  it('drops the marks before the words when it is short', () => {
    expect(fitWidget(view, { width: 180, height: 80, fontScale: 1 })).toMatchObject({ text: view.text, showMarks: false });
  });
  it("drops the area's name before it cuts the words", () => {
    const text = 'Send Mira a thoughtful text';
    const waiting = widgetView({ ...base, efforts: [{ ...effort('love', '07:00'), smallestText: text }] });
    expect(fitWidget(waiting, { width: 180, height: 80, fontScale: 1 })).toMatchObject({
      text, showArea: false, showMarks: false, maxLines: 2,
    });
    expect(fitWidget(waiting, { width: 340, height: 100, fontScale: 1 })).toMatchObject({ text, showArea: true });
  });
  it('counts lines by whole words, so a long word leaves no surprise', () => {
    const long = { ...view, text: 'Congratulate Bartholomew wholeheartedly', longText: 'Congratulate Bartholomew wholeheartedly' };
    // Three words that can't share a line need three, though their letters would fill only two.
    expect(fitWidget(long, { width: 220, height: 120, fontScale: 1 }).maxLines).toBeGreaterThanOrEqual(3);
  });
  it('always leaves one line, however little room there is', () => {
    expect(fitWidget(view, { width: 60, height: 40, fontScale: 2 }).maxLines).toBe(1);
  });
});
