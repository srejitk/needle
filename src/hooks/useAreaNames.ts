import { useMemo } from 'react';
import type { AreaId } from '../db/types';
import { useAreaStore } from '../store/useAreaStore';

export function useAreaNames(): Map<AreaId, string> {
  const areas = useAreaStore(s => s.areas);
  return useMemo(() => new Map(areas.map(a => [a.id, a.name])), [areas]);
}
