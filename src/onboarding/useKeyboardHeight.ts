import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Android is edge-to-edge, so the window no longer resizes for the keyboard;
 * lift the footer ourselves so Next stays reachable.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
