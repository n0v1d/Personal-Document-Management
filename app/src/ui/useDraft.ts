import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { drafts } from '../lib/drafts';

/** Files are compared by size: turning their bytes into text on every keystroke would be far too slow. */
const snapshot = (value: unknown) => JSON.stringify(value, (_, v) => (v instanceof Uint8Array ? v.length : v));

/** Form state that survives the app locking, and asks before it is thrown away. */
export function useDraft<T extends object>(key: string, initial: () => T) {
  const navigation = useNavigation();
  const [base] = useState(initial);
  const [value, setValue] = useState<T>(() => (drafts.get(key) as T) ?? base);
  const [done, setDone] = useState(false);
  const dirty = !done && snapshot(value) !== snapshot(base);

  useEffect(() => {
    if (dirty) drafts.set(key, value);
    else drafts.delete(key);
  }, [key, dirty, value]);

  usePreventRemove(dirty, ({ data }) => {
    Alert.alert('Discard your changes?', 'What you entered has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard', style: 'destructive',
        onPress: () => {
          drafts.delete(key);
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  // Leaves only after the guard above has been switched off.
  useEffect(() => {
    if (done) router.back();
  }, [done]);

  const setter = <K extends keyof T>(name: K) => (next: T[K] | ((current: T[K]) => T[K])) =>
    setValue((v) => ({ ...v, [name]: typeof next === 'function' ? (next as (c: T[K]) => T[K])(v[name]) : next }));

  return {
    value,
    setter,
    close() {
      drafts.delete(key);
      setDone(true);
    },
  };
}
