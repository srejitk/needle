import { makeMockDb } from '../../../testing/mockDb';
import { addPhoto, deletePhoto, deletePhotosForCheckin, getPhotosForCheckins } from '../photos';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-p' }));

const mockDb = makeMockDb();
beforeEach(() => jest.clearAllMocks());

describe('photos queries', () => {
  it('addPhoto inserts with defaults', async () => {
    const p = await addPhoto(mockDb as any, {
      checkinId: 'c1',
      fileName: 'a.jpg',
      thumbName: 'a_t.jpg',
      width: 1600,
      height: 1200,
    });
    const [sql, params] = mockDb.runAsync.mock.calls[0];
    expect(sql).toContain('INSERT INTO photos');
    expect(params.slice(0, 7)).toEqual(['uuid-p', 'c1', 'a.jpg', 'a_t.jpg', 1600, 1200, 0]);
    expect(p.id).toBe('uuid-p');
  });

  it('getPhotosForCheckins returns [] without querying for empty input', async () => {
    expect(await getPhotosForCheckins(mockDb as any, [])).toEqual([]);
    expect(mockDb.getAllAsync).not.toHaveBeenCalled();
  });

  it('getPhotosForCheckins builds placeholders and maps rows', async () => {
    mockDb.getAllAsync.mockResolvedValueOnce([
      {
        id: 'p1',
        checkin_id: 'c1',
        file_name: 'a.jpg',
        thumb_name: 'a_t.jpg',
        width: 10,
        height: 20,
        sort: 0,
        created_at: 't',
      },
    ]);
    const photos = await getPhotosForCheckins(mockDb as any, ['c1', 'c2']);
    const [sql, params] = mockDb.getAllAsync.mock.calls[0];
    expect(sql).toContain('IN (?,?)');
    expect(params).toEqual(['c1', 'c2']);
    expect(photos[0]).toMatchObject({ checkinId: 'c1', fileName: 'a.jpg', thumbName: 'a_t.jpg' });
  });

  it('deletePhotosForCheckin deletes every row of the check-in', async () => {
    await deletePhotosForCheckin(mockDb as any, 'c1');
    expect(mockDb.runAsync).toHaveBeenCalledWith('DELETE FROM photos WHERE checkin_id = ?', ['c1']);
  });

  it('deletePhoto deletes the row', async () => {
    await deletePhoto(mockDb as any, 'p1');
    expect(mockDb.runAsync).toHaveBeenCalledWith('DELETE FROM photos WHERE id = ?', ['p1']);
  });
});
