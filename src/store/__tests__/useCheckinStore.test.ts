import { makeMockDb } from '../../testing/mockDb';
import { upsertCheckin, deleteCheckin } from '../../db/queries/checkins';
import { addPhoto, deletePhoto, getPhotosForCheckins, setPhotoSort } from '../../db/queries/photos';
import type { Checkin, Photo } from '../../db/types';
import { deletePhotoFiles, storePhotos } from '../../photos/storePhotos';
import { useCheckinStore } from '../useCheckinStore';

const mockDb = makeMockDb();
jest.mock('../../db/client', () => ({ getDB: () => mockDb }));
jest.mock('../../db/queries/checkins', () => ({
  upsertCheckin: jest.fn(),
  deleteCheckin: jest.fn(),
  getCheckinsForDate: jest.fn(async () => []),
  countCheckinsOn: jest.fn(async () => 0),
  hasCheckinsBefore: jest.fn(async () => false),
}));
jest.mock('../../db/queries/photos', () => ({
  addPhoto: jest.fn(),
  deletePhoto: jest.fn(),
  setPhotoSort: jest.fn(),
  getPhotosForCheckins: jest.fn(async () => []),
}));
jest.mock('../../photos/storePhotos', () => ({ storePhotos: jest.fn(), deletePhotoFiles: jest.fn() }));

const checkin = { id: 'c1' } as Checkin;
const oldPhoto = { id: 'old', checkinId: 'c1', fileName: 'old.jpg', thumbName: 'old_t.jpg' } as Photo;
const stored = { id: 'f1', fileName: 'f1.jpg', thumbName: 'f1_t.jpg', width: 1600, height: 1200 };
const picked = [{ uri: 'file:///x.jpg', width: 4000, height: 3000 }];

beforeEach(() => {
  jest.clearAllMocks();
  (upsertCheckin as jest.Mock).mockResolvedValue(checkin);
  (storePhotos as jest.Mock).mockResolvedValue([stored]);
  (addPhoto as jest.Mock).mockImplementation(async (_db, input) => ({ id: 'row', ...input }));
  (getPhotosForCheckins as jest.Mock).mockResolvedValue([]);
});

describe('useCheckinStore.checkIn', () => {
  it('stores files, replaces photo rows and drops replaced files', async () => {
    (getPhotosForCheckins as jest.Mock).mockResolvedValueOnce([oldPhoto]);
    const result = await useCheckinStore.getState().checkIn('e1', 'small', null, picked);
    expect(storePhotos).toHaveBeenCalledWith(picked);
    expect(deletePhoto).toHaveBeenCalledWith(mockDb, 'old');
    expect(addPhoto).toHaveBeenCalledWith(
      mockDb,
      expect.objectContaining({ checkinId: 'c1', fileName: 'f1.jpg', thumbName: 'f1_t.jpg', sort: 0 }),
    );
    expect(deletePhotoFiles).toHaveBeenCalledWith([oldPhoto]);
    expect(result.photos).toHaveLength(1);
  });

  it('keeps chosen photos, adds new ones after them, and drops only the rest', async () => {
    const dropped = { ...oldPhoto, id: 'dropped' };
    (getPhotosForCheckins as jest.Mock).mockResolvedValueOnce([dropped, oldPhoto]);
    const result = await useCheckinStore.getState().checkIn('e1', 'small', null, [oldPhoto, ...picked]);
    expect(storePhotos).toHaveBeenCalledWith(picked);
    expect(deletePhoto).toHaveBeenCalledTimes(1);
    expect(deletePhoto).toHaveBeenCalledWith(mockDb, 'dropped');
    expect(setPhotoSort).toHaveBeenCalledWith(mockDb, 'old', 0);
    expect(deletePhotoFiles).toHaveBeenCalledWith([dropped]);
    expect(result.photos.map(p => [p.id, p.sort])).toEqual([['old', 0], ['row', 1]]);
  });

  it('writes the given day instead of today', async () => {
    await useCheckinStore.getState().checkIn('e1', 'small', 'late', null, '2026-01-02');
    expect(upsertCheckin).toHaveBeenCalledWith(mockDb, 'e1', '2026-01-02', 'small', 'late');
  });

  it('leaves photos alone when none are passed', async () => {
    await useCheckinStore.getState().checkIn('e1', 'small', null, null);
    expect(storePhotos).not.toHaveBeenCalled();
    expect(deletePhoto).not.toHaveBeenCalled();
    expect(deletePhotoFiles).toHaveBeenCalledWith([]);
  });

  it('removes the new files when the database write fails', async () => {
    (upsertCheckin as jest.Mock).mockRejectedValueOnce(new Error('db'));
    await expect(useCheckinStore.getState().checkIn('e1', 'small', null, picked)).rejects.toThrow('db');
    expect(deletePhotoFiles).toHaveBeenCalledWith([stored]);
  });
});

describe('useCheckinStore.undo', () => {
  it('deletes the check-in and its photo files', async () => {
    (getPhotosForCheckins as jest.Mock).mockResolvedValueOnce([oldPhoto]);
    await useCheckinStore.getState().undo('c1');
    expect(deleteCheckin).toHaveBeenCalledWith(mockDb, 'c1');
    expect(deletePhotoFiles).toHaveBeenCalledWith([oldPhoto]);
  });
});

describe('useCheckinStore deferred removal', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('commits once after the grace period', async () => {
    const s = useCheckinStore.getState();
    s.scheduleRemoval('c1', 5000);
    jest.advanceTimersByTime(4999);
    expect(deleteCheckin).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    await s.commitRemoval('c1');
    expect(deleteCheckin).toHaveBeenCalledTimes(1);
  });

  it('is cancelled by put it back', async () => {
    const s = useCheckinStore.getState();
    s.scheduleRemoval('c1', 5000);
    expect(s.cancelRemoval('c1')).toBe(true);
    jest.advanceTimersByTime(10000);
    await s.commitRemoval('c1');
    expect(deleteCheckin).not.toHaveBeenCalled();
  });

  it('commits immediately on unmount, and only once', async () => {
    const s = useCheckinStore.getState();
    s.scheduleRemoval('c1', 5000);
    s.scheduleRemoval('c1', 5000);
    await Promise.all([s.commitRemoval('c1'), s.commitRemoval('c1')]);
    jest.advanceTimersByTime(10000);
    await Promise.resolve();
    expect(deleteCheckin).toHaveBeenCalledTimes(1);
    expect(s.cancelRemoval('c1')).toBe(false);
  });
});
