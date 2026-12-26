import { makeMockDb } from '../../../testing/mockDb';
import {
  archiveEffort,
  createEffort,
  getActiveEfforts,
  getEffortById,
  replaceEffort,
  replaceEffortKeepingDay,
  updateEffort,
} from '../efforts';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' }));

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

const row = {
  id: 'e1',
  area_id: 'love',
  full_text: 'Call Mira',
  small_text: 'Text Mira',
  smallest_text: 'Send a heart',
  default_time: '19:00',
  intent: 'Time with Mira',
  created_at: '2026-10-01T00:00:00.000Z',
  archived_at: null,
};

describe('efforts queries', () => {
  it('getActiveEfforts maps rows', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([row]);
    const result = await getActiveEfforts(mockDb as any);
    expect(mockDb.getAllAsync.mock.calls[0][0]).toContain('archived_at IS NULL');
    expect(result).toEqual([
      {
        id: 'e1',
        areaId: 'love',
        fullText: 'Call Mira',
        smallText: 'Text Mira',
        smallestText: 'Send a heart',
        defaultTime: '19:00',
        intent: 'Time with Mira',
        createdAt: '2026-10-01T00:00:00.000Z',
        archivedAt: null,
      },
    ]);
  });

  it('maps a missing intent to null', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([{ ...row, intent: null }]);
    const [effort] = await getActiveEfforts(mockDb as any);
    expect(effort.intent).toBeNull();
  });

  it('getEffortById returns null when missing', async () => {
    mockDb.getFirstAsync.mockResolvedValueOnce(null);
    expect(await getEffortById(mockDb as any, 'nope')).toBeNull();
    expect(mockDb.getFirstAsync.mock.calls[0][1]).toEqual(['nope']);
  });

  it('createEffort archives the area\'s active effort then inserts, in a transaction', async () => {
    const created = await createEffort(mockDb as any, {
      areaId: 'love',
      fullText: 'a',
      smallText: 'b',
      smallestText: 'c',
      defaultTime: '07:00',
    });
    expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(1);
    const [archiveSql, archiveParams] = mockDb.runAsync.mock.calls[0];
    expect(archiveSql).toContain('UPDATE efforts SET archived_at');
    expect(archiveSql).toContain('archived_at IS NULL');
    expect(archiveParams[1]).toBe('love');
    const [insertSql, insertParams] = mockDb.runAsync.mock.calls[1];
    expect(insertSql).toContain('INSERT INTO efforts');
    expect(insertSql).toContain('intent');
    expect(insertParams.slice(0, 6)).toEqual(['uuid-1', 'love', 'a', 'b', 'c', '07:00']);
    expect(insertParams[7]).toBeNull();
    expect(created.id).toBe('uuid-1');
    expect(created.intent).toBeNull();
    expect(created.archivedAt).toBeNull();
  });

  it('createEffort stores the intent when given', async () => {
    const created = await createEffort(mockDb as any, {
      areaId: 'health',
      fullText: 'a',
      smallText: 'b',
      smallestText: 'c',
      defaultTime: '07:00',
      intent: 'Getting strong again',
    });
    expect(mockDb.runAsync.mock.calls[1][1][7]).toBe('Getting strong again');
    expect(created.intent).toBe('Getting strong again');
  });

  it('replaceEffort opens no transaction of its own', async () => {
    await replaceEffort(mockDb as any, {
      areaId: 'money',
      fullText: 'a',
      smallText: 'b',
      smallestText: 'c',
      defaultTime: '19:30',
    });
    expect(mockDb.withTransactionAsync).not.toHaveBeenCalled();
    expect(mockDb.runAsync).toHaveBeenCalledTimes(2);
  });

  describe('replaceEffortKeepingDay', () => {
    const input = {
      areaId: 'love' as const,
      fullText: 'a',
      smallText: 'b',
      smallestText: 'c',
      defaultTime: '07:00',
      intent: 'x',
    };

    it("archives, inserts, then moves today's check-in to the new effort, in one transaction", async () => {
      mockDb.getFirstAsync.mockResolvedValueOnce({ id: 'old-effort' });
      const created = await replaceEffortKeepingDay(mockDb as any, input, '2026-10-21');
      expect(mockDb.withTransactionAsync).toHaveBeenCalledTimes(1);
      expect(mockDb.getFirstAsync.mock.calls[0][1]).toEqual(['love']);
      const sqls = mockDb.runAsync.mock.calls.map(c => c[0] as string);
      expect(sqls[0]).toContain('UPDATE efforts SET archived_at');
      expect(sqls[1]).toContain('INSERT INTO efforts');
      expect(sqls[2]).toBe('UPDATE checkins SET effort_id = ? WHERE effort_id = ? AND log_date = ?');
      expect(mockDb.runAsync.mock.calls[2][1]).toEqual(['uuid-1', 'old-effort', '2026-10-21']);
      expect(created.id).toBe('uuid-1');
    });

    it('moves nothing when the area had no active effort', async () => {
      mockDb.getFirstAsync.mockResolvedValueOnce(null);
      await replaceEffortKeepingDay(mockDb as any, input, '2026-10-21');
      expect(mockDb.runAsync).toHaveBeenCalledTimes(2);
    });
  });

  it('updateEffort can set the intent', async () => {
    await updateEffort(mockDb as any, 'e1', { intent: 'New focus' });
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toBe('UPDATE efforts SET intent = ? WHERE id = ?');
    expect(params).toEqual(['New focus', 'e1']);
  });

  it('updateEffort only sets provided fields', async () => {
    await updateEffort(mockDb as any, 'e1', { smallText: 'x', defaultTime: '08:30' });
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toBe('UPDATE efforts SET small_text = ?, default_time = ? WHERE id = ?');
    expect(params).toEqual(['x', '08:30', 'e1']);
  });

  it('updateEffort is a no-op without fields', async () => {
    await updateEffort(mockDb as any, 'e1', {});
    expect(mockDb.runAsync).not.toHaveBeenCalled();
  });

  it('archiveEffort sets archived_at for the id', async () => {
    await archiveEffort(mockDb as any, 'e1');
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toContain('SET archived_at');
    expect(params[1]).toBe('e1');
  });
});
