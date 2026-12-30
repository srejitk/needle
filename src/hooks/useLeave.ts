import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Goes back once, however often it is tapped, and to Today when there is nothing behind. */
export function useLeave(): () => void {
  const router = useRouter();
  const leaving = useRef(false);
  return useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
}
