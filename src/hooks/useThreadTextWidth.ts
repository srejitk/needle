import { useWindowDimensions } from 'react-native';
import { THREAD_RIGHT_GAP, THREAD_TEXT_MAX, THREAD_TEXT_X } from '../theme/thread';

/** Width of the text column beside the thread, capped on wide screens. */
export function useThreadTextWidth(): number {
  const { width } = useWindowDimensions();
  return Math.min(THREAD_TEXT_MAX, width - THREAD_TEXT_X - THREAD_RIGHT_GAP);
}
