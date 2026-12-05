import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Current on-screen keyboard height in px, 0 when the keyboard is hidden.
 *
 * Subscribes to the platform's "will" events on iOS (they fire before the
 * keyboard animation, so layout padding grows together with the keyboard)
 * and the "did" events on Android, where "will" events do not exist.
 * Listeners are removed on unmount.
 *
 * Used to add matching bottom padding to a ScrollView so a focused
 * TextInput near the end of the content can be scrolled clear of the
 * keyboard instead of staying covered by it.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return height;
}
