import { openRealDb } from '../../../testing/realDb';
import { getAreas } from '../areas';

it('gives the four areas in their order', async () => {
  expect((await getAreas(openRealDb())).map(a => a.name)).toEqual(['Health', 'Work', 'Love', 'Money']);
});
