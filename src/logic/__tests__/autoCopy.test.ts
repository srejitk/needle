import { addCopy, autoCopyText, copyIsDue, folderName, parseAutoCopy, startAutoCopy } from '../autoCopy';

const TREE = 'content://com.android.externalstorage.documents/tree/';
const state = startAutoCopy(`${TREE}primary%3ADocuments%2FNeedle/`);
const made = (day: string) => ({ uri: `file-${day}`, day });

describe('copyIsDue', () => {
  it.each([
    ['never made', [], true],
    ['made today', [made('2026-12-26')], false],
    ['six days ago', [made('2026-12-20')], false],
    ['a week ago', [made('2026-12-19')], true],
    ['made in the future, by a wrong clock', [made('2027-05-01')], true],
  ])('%s', (_, copies, due) => {
    expect(copyIsDue({ ...state, copies }, '2026-12-26')).toBe(due);
  });

  it('tries again after a failure, however recent the last good one', () => {
    expect(copyIsDue({ ...state, copies: [made('2026-12-26')], trouble: true }, '2026-12-26')).toBe(true);
  });
});

it('keeps the three newest copies', () => {
  const full = { ...state, copies: ['2026-12-19', '2026-12-12', '2026-12-05'].map(made), writing: 'x', trouble: true };
  const { next, expired } = addCopy(full, made('2026-12-26'));
  expect(next.copies.map(c => c.day)).toEqual(['2026-12-26', '2026-12-19', '2026-12-12']);
  expect(next).toMatchObject({ writing: null, trouble: false });
  expect(expired).toEqual([made('2026-12-05')]);
});

it('reads back what it stored, and nothing else', () => {
  expect(parseAutoCopy(JSON.stringify(state))).toEqual(state);
  for (const bad of [null, '', '{', 'null', '{}', '{"folder":1}']) expect(parseAutoCopy(bad)).toBeNull();
});

it('names the folder only when its address does', () => {
  expect(folderName(`${TREE}primary%3ADocuments%2FNeedle/`)).toBe('Needle');
  expect(folderName(`${TREE}primary%3ADocuments`)).toBe('Documents');
  expect(folderName('content://org.nextcloud.documents/tree/2f1a')).toBeNull();
});

it('says where and when', () => {
  expect(autoCopyText(state, '2026-12-26')).toBe('Needle saves a copy to your Needle folder once a week.');
  expect(autoCopyText({ ...state, copies: [made('2026-12-26')] }, '2026-12-26')).toMatch(/was today\.$/);
  expect(autoCopyText({ ...state, copies: [made('2026-12-20')] }, '2026-12-26')).toMatch(/was on Sunday, 20 December\.$/);
});
