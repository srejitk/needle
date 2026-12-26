import { makeMockDb } from '../../../testing/mockDb';
import {
  countCheckinsOn,
  deleteCheckin,
  getCheckinById,
  getCheckinsForDate,
  getEntriesBetween,
  getThreadEntry,
  getThreadPage,
  getThreadYears,
  hasCheckinsBefore,
  moveCheckinToEffort,
  upsertCheckin,
} from '../checkins';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-c' }));

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

const row = {
  id: 'c1',
  effort_id: 'e1',
  log_date: '2026-10-19',
  size: 'small',
  note: null,
  created_at: '2026-10-19T19:00:00.000Z',
};

describe('checkins queries', () => {
  it('upsertCheckin uses ON CONFLICT and returns the stored row', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ ...row, size: 'full', note: 'good' });
    const result = await upsertCheckin(mockDb as any, 'e1', '2026-10-19', 'full', 'good');
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toContain('ON CONFLICT(effort_id, log_date) DO UPDATE');
    expect(params.slice(0, 5)).toEqual(['uuid-c', 'e1', '2026-10-19', 'full', 'good']);
    expect(mockDb.getFirstAsync.mock.calls[0][1]).toEqual(['e1', '2026-10-19']);
    expect(result).toMatchObject({ id: 'c1', effortId: 'e1', size: 'full', note: 'good' });
  });

  it('getEntriesBetween takes in the first date and leaves out the last, oldest first', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([{ ...row, area_id: 'love', area_name: 'Love' }]);
    const found = await getEntriesBetween(mockDb as any, '2026-01-01', '2027-01-01');
    const [sql, params] = mockDb.getAllAsync.mock.calls[0];
    expect(sql).toContain('c.log_date >= ? AND c.log_date < ?');
    expect(sql).toContain('ORDER BY c.log_date ASC');
    expect(params).toEqual(['2026-01-01', '2027-01-01']);
    expect(found[0]).toMatchObject({ id: 'c1', areaId: 'love', areaName: 'Love' });
  });

  it('getThreadYears reads years as numbers', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([{ year: '2026', days: 40 }]);
    expect(await getThreadYears(mockDb as any)).toEqual([{ year: 2026, days: 40 }]);
  });

  it('deleteCheckin deletes by id', async () => {
    await deleteCheckin(mockDb as any, 'c1');
    expect(mockDb.runAsync).toHaveBeenCalledWith('DELETE FROM checkins WHERE id = ?', ['c1']);
  });

  it('getCheckinById maps a row, null note stays null', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(row);
    const c = await getCheckinById(mockDb as any, 'c1');
    expect(c).toEqual({
      id: 'c1',
      effortId: 'e1',
      logDate: '2026-10-19',
      size: 'small',
      note: null,
      createdAt: '2026-10-19T19:00:00.000Z',
    });
  });

  it('getCheckinById returns null when missing', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    expect(await getCheckinById(mockDb as any, 'x')).toBeNull();
  });

  it('getCheckinsForDate filters by date', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([row]);
    const list = await getCheckinsForDate(mockDb as any, '2026-10-19');
    expect(mockDb.getAllAsync.mock.calls[0][1]).toEqual(['2026-10-19']);
    expect(list).toHaveLength(1);
  });

  it('getThreadPage limits both the days and the entries to an area', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([]);
    await getThreadPage(mockDb as any, '2026-10-20', 7, 'love');
    const [sql, params] = mockDb.getAllAsync.mock.calls[0];
    expect(params).toEqual(['2026-10-20', 'love', 7, 'love']);
    expect(sql.match(/\?/g)).toHaveLength(4);
  });

  it('getThreadPage passes beforeDate and limit and joins effort + area', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([
      {
        ...row,
        area_id: 'love',
        area_name: 'Love',
        area_color: '#C08A86',
        full_text: 'f',
        small_text: 's',
        smallest_text: 'ss',
      },
    ]);
    const entries = await getThreadPage(mockDb as any, '2026-10-20', 7);
    const [sql, params] = mockDb.getAllAsync.mock.calls[0];
    expect(sql).toContain('JOIN efforts');
    expect(sql).toContain('JOIN areas');
    expect(sql).toContain('ORDER BY c.log_date DESC');
    expect(params).toEqual(['2026-10-20', 7]);
    expect(sql).not.toContain('area_id = ?');
    expect(entries[0]).toMatchObject({
      areaId: 'love',
      areaName: 'Love',
      areaColor: '#C08A86',
      smallestText: 'ss',
    });
  });

  it('getThreadEntry joins effort + area and maps the row', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({
      ...row,
      note: 'Walked',
      area_id: 'health',
      area_name: 'Health',
      area_color: '#86A08A',
      full_text: 'f',
      small_text: 's',
      smallest_text: 'ss',
    });
    const entry = await getThreadEntry(mockDb as any, 'c1');
    const [sql, params] = mockDb.getFirstAsync.mock.calls[0];
    expect(sql).toContain('JOIN efforts');
    expect(sql).toContain('JOIN areas');
    expect(sql).toContain('WHERE c.id = ?');
    expect(params).toEqual(['c1']);
    expect(entry).toMatchObject({ id: 'c1', note: 'Walked', areaName: 'Health', fullText: 'f' });
  });

  it('getThreadEntry returns null when missing', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    expect(await getThreadEntry(mockDb as any, 'x')).toBeNull();
  });

  it('countCheckinsOn returns the count for the date', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ n: 3 });
    expect(await countCheckinsOn(mockDb as any, '2026-10-19')).toBe(3);
    expect(mockDb.getFirstAsync.mock.calls[0][1]).toEqual(['2026-10-19']);
  });

  it('countCheckinsOn is 0 when there is no row', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    expect(await countCheckinsOn(mockDb as any, '2026-10-19')).toBe(0);
  });

  it('hasCheckinsBefore is true when a row exists strictly before the date', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce({ found: 1 });
    expect(await hasCheckinsBefore(mockDb as any, '2026-10-20')).toBe(true);
    const [sql, params] = mockDb.getFirstAsync.mock.calls[0];
    expect(sql).toContain('log_date < ?');
    expect(params).toEqual(['2026-10-20']);
  });

  it('hasCheckinsBefore is false when nothing is found', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    expect(await hasCheckinsBefore(mockDb as any, '2026-10-20')).toBe(false);
  });
});

describe('moveCheckinToEffort', () => {
  it("moves only the given day's check-in from one effort to another", async () => {
    await moveCheckinToEffort(mockDb as any, 'old', 'new', '2026-10-21');
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toBe('UPDATE checkins SET effort_id = ? WHERE effort_id = ? AND log_date = ?');
    expect(params).toEqual(['new', 'old', '2026-10-21']);
  });
});
