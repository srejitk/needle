import { makeMockDb } from '../../../testing/mockDb';
import { getAreas } from '../areas';

it('getAreas maps rows ordered by sort', async () => {
  const mockDb = makeMockDb();
  mockDb.getAllAsync.mockResolvedValueOnce([
    { id: 'health', name: 'Health', color: '#86A08A', glyph: 'leaf', sort: 1 },
  ]);
  const areas = await getAreas(mockDb as any);
  expect(mockDb.getAllAsync.mock.calls[0][0]).toContain('ORDER BY sort');
  expect(areas).toEqual([
    { id: 'health', name: 'Health', color: '#86A08A', glyph: 'leaf', sort: 1 },
  ]);
});
