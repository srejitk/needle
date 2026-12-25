import type { Photo, ThreadEntry } from '../../db/types';
import { getThreadPage } from '../../db/queries/checkins';
import { getPhotosForCheckins } from '../../db/queries/photos';
import { PAGE_DAYS, useThreadStore } from '../useThreadStore';

jest.mock('../../db/client', () => ({ getDB: () => ({}) }));
jest.mock('../../db/queries/checkins', () => ({ getThreadPage: jest.fn() }));
jest.mock('../../db/queries/photos', () => ({ getPhotosForCheckins: jest.fn(async () => []) }));
jest.mock('../../logic/dates', () => ({
  ...jest.requireActual('../../logic/dates'),
  todayString: () => '2026-10-20',
}));

const mockPage = getThreadPage as jest.Mock;
const mockPhotos = getPhotosForCheckins as jest.Mock;

function photo(id: string, checkinId: string, sort: number): Photo {
  return { id, checkinId, sort } as Photo;
}

function entries(dates: string[]): ThreadEntry[] {
  return dates.map(logDate => ({ id: `c-${logDate}`, logDate }) as ThreadEntry);
}

function days(count: number, from = 19): string[] {
  return Array.from({ length: count }, (_, i) => `2026-09-${String(from - i).padStart(2, '0')}`);
}

beforeEach(() => {
  jest.clearAllMocks();
  useThreadStore.setState({ view: { areaId: null, month: null }, entries: [], photosByCheckin: {}, oldestLoaded: null, reachedEnd: false, loaded: false });
});

describe('useThreadStore', () => {
  it('loadFirst asks for tomorrow and a page of days plus today', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().loadFirst();
    expect(mockPage).toHaveBeenCalledWith({}, '2026-10-21', PAGE_DAYS + 1, null);
    const state = useThreadStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.reachedEnd).toBe(false);
    expect(state.oldestLoaded).toBe('2026-09-05');
  });

  it('setView starts from the end of the month, for one area, and keeps to it when paging', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1))).mockResolvedValueOnce([]);
    await useThreadStore.getState().setView({ areaId: 'love', month: '2026-09' });
    expect(mockPage).toHaveBeenLastCalledWith({}, '2026-10-01', PAGE_DAYS + 1, 'love');
    await useThreadStore.getState().loadMore();
    expect(mockPage).toHaveBeenLastCalledWith({}, '2026-09-05', PAGE_DAYS, 'love');
  });

  it('reaches the end when fewer days come back', async () => {
    mockPage.mockResolvedValueOnce(entries(days(3)));
    await useThreadStore.getState().loadFirst();
    expect(useThreadStore.getState().reachedEnd).toBe(true);
  });

  it('loadMore pages before the oldest loaded day and appends', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().loadFirst();
    mockPage.mockResolvedValueOnce(entries(['2026-08-30', '2026-08-29']));
    await useThreadStore.getState().loadMore();
    expect(mockPage).toHaveBeenLastCalledWith({}, '2026-09-05', PAGE_DAYS, null);
    const state = useThreadStore.getState();
    expect(state.entries).toHaveLength(PAGE_DAYS + 3);
    expect(state.oldestLoaded).toBe('2026-08-29');
    expect(state.reachedEnd).toBe(true);
  });

  it('does not load more once the end is reached', async () => {
    mockPage.mockResolvedValueOnce(entries(days(2)));
    await useThreadStore.getState().loadFirst();
    await useThreadStore.getState().loadMore();
    expect(mockPage).toHaveBeenCalledTimes(1);
  });

  it('ignores a second loadMore while one is running', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().loadFirst();
    let release: (value: ThreadEntry[]) => void = () => undefined;
    mockPage.mockReturnValueOnce(new Promise<ThreadEntry[]>(resolve => (release = resolve)));
    const first = useThreadStore.getState().loadMore();
    await useThreadStore.getState().loadMore();
    release(entries(['2026-08-30']));
    await first;
    expect(mockPage).toHaveBeenCalledTimes(2);
  });

  it('refresh reloads at least as many days as are on screen', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().loadFirst();
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().refresh();
    expect(mockPage).toHaveBeenLastCalledWith({}, '2026-10-21', PAGE_DAYS + 1, null);
  });

  it('drops a stale loadMore when a refresh lands first', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().loadFirst();
    let release: (value: ThreadEntry[]) => void = () => undefined;
    mockPage.mockReturnValueOnce(new Promise<ThreadEntry[]>(resolve => (release = resolve)));
    const more = useThreadStore.getState().loadMore();
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    await useThreadStore.getState().refresh();
    release(entries(['2026-08-30']));
    await more;
    expect(useThreadStore.getState().entries).toHaveLength(PAGE_DAYS + 1);
  });

  it('attaches photos to their check-ins on load', async () => {
    mockPage.mockResolvedValueOnce(entries(['2026-10-19', '2026-10-18']));
    mockPhotos.mockResolvedValueOnce([
      photo('p1', 'c-2026-10-19', 0),
      photo('p2', 'c-2026-10-19', 1),
      photo('p3', 'c-2026-10-18', 0),
    ]);
    await useThreadStore.getState().loadFirst();
    expect(mockPhotos).toHaveBeenCalledWith({}, ['c-2026-10-19', 'c-2026-10-18']);
    const { photosByCheckin } = useThreadStore.getState();
    expect(photosByCheckin['c-2026-10-19'].map(p => p.id)).toEqual(['p1', 'p2']);
    expect(photosByCheckin['c-2026-10-18'].map(p => p.id)).toEqual(['p3']);
  });

  it('keeps earlier photos when a later page loads', async () => {
    mockPage.mockResolvedValueOnce(entries(days(PAGE_DAYS + 1)));
    mockPhotos.mockResolvedValueOnce([photo('p1', 'c-2026-09-19', 0)]);
    await useThreadStore.getState().loadFirst();
    mockPage.mockResolvedValueOnce(entries(['2026-08-30']));
    mockPhotos.mockResolvedValueOnce([photo('p9', 'c-2026-08-30', 0)]);
    await useThreadStore.getState().loadMore();
    const { photosByCheckin } = useThreadStore.getState();
    expect(Object.keys(photosByCheckin).sort()).toEqual(['c-2026-08-30', 'c-2026-09-19']);
  });
});
