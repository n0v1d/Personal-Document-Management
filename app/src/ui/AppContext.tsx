import { Directory, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import type { Backend } from '../data/backend';
import { createLocalBackend, eraseLocalData } from '../data/local';
import { createRemoteBackend, type RemoteBackend, type Session } from '../data/remote';
import { fromBase64, toBase64 } from '../lib/base64';
import { drafts } from '../lib/drafts';
import { clearReminders, syncReminders } from '../lib/notifications';
import type { Answer } from '../lib/recovery';
import type { Item } from '../lib/types';
import { decrypt, encrypt } from '../security/aes';
import { lockHeld } from '../security/autolock';
import * as vault from '../security/vault';
import { errorText } from './components';

export type Mode = 'local' | 'server';
type Phase = 'loading' | 'onboarding' | 'locked' | 'connect' | 'ready';

/** How long an Android camera or file picker may stay in front before the vault locks anyway. */
const PICKER_GRACE_MS = 2 * 60_000;

/** Decrypted copies only ever exist here, and are wiped on lock and on launch. */
export const tempDir = () => new Directory(Paths.cache, 'open');
function wipeTemp() {
  if (tempDir().exists) tempDir().delete();
}

function useAppState() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [mode, setMode] = useState<Mode>('local');
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);
  const key = useRef<Uint8Array | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const lock = useCallback(() => {
    key.current = null;
    setSession(null);
    setItems([]);
    // Another app may still be reading a file that is being shared; launch and the next lock catch it.
    if (!lockHeld()) wipeTemp();
    setPhase('locked');
  }, []);

  useEffect(() => {
    wipeTemp();
    (async () => {
      setMode(((await SecureStore.getItemAsync('mode')) as Mode) || 'local');
      setPhase((await vault.isSetUp()) ? 'locked' : 'onboarding');
    })();
  }, []);

  useEffect(() => {
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (state) => {
      const unlocked = phaseRef.current === 'ready' || phaseRef.current === 'connect';
      if (state === 'background' && unlocked) {
        // On Android the camera and file pickers are separate apps, so they also send us to the background.
        // iOS shows them inside the app: there, going to the background always means the user left.
        if (Platform.OS === 'android' && lockHeld()) leftAt = Date.now();
        else lock();
      }
      if (state === 'active') {
        if (leftAt && unlocked && Date.now() - leftAt > PICKER_GRACE_MS) lock();
        leftAt = 0;
      }
    });
    return () => sub.remove();
  }, [lock]);

  const signedOut = useCallback(async () => {
    await SecureStore.deleteItemAsync('session');
    await clearReminders();
    drafts.clear();
    setSession(null);
    setItems([]);
    setPhase('connect');
  }, []);

  const backend: Backend | RemoteBackend | null = useMemo(() => {
    if (phase !== 'ready' || !key.current) return null;
    if (mode === 'local') return createLocalBackend(key.current);
    return session && createRemoteBackend(session, signedOut);
  }, [phase, mode, session, signedOut]);

  const refresh = useCallback(async () => {
    if (!backend) return;
    setLoading(true);
    try {
      const next = await backend.list();
      setItems(next);
      setLoadError('');
      syncReminders(next);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [backend]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function saveMode(next: Mode) {
    await SecureStore.setItemAsync('mode', next);
    setMode(next);
  }

  return {
    phase, mode, session, items, loading, loadError, backend, refresh, lock,
    remote: mode === 'server' ? (backend as RemoteBackend | null) : null,

    async setUp(nextMode: Mode, pin: string, useBiometrics: boolean, answers: Answer[]) {
      const dataKey = await vault.createVault(pin);
      await vault.setRecovery(dataKey, answers);
      if (useBiometrics) await vault.enableBiometrics(dataKey).catch(() => {});
      await SecureStore.deleteItemAsync('session');
      await saveMode(nextMode);
      key.current = dataKey;
      setPhase(nextMode === 'server' ? 'connect' : 'ready');
    },

    async unlocked(dataKey: Uint8Array) {
      key.current = dataKey;
      if (mode === 'local') return setPhase('ready');
      const stored = await SecureStore.getItemAsync('session');
      if (!stored) return setPhase('connect');
      try {
        setSession(JSON.parse(new TextDecoder().decode(await decrypt(dataKey, fromBase64(stored)))));
        setPhase('ready');
      } catch {
        setPhase('connect');
      }
    },

    async connected(next: Session) {
      const sealed = await encrypt(key.current!, new TextEncoder().encode(JSON.stringify(next)));
      await SecureStore.setItemAsync('session', toBase64(sealed));
      setSession(next);
      setPhase('ready');
    },

    async useOffline() {
      await saveMode('local');
      setPhase('ready');
    },

    signedOut,

    async enableBiometrics() {
      await vault.enableBiometrics(key.current!);
    },

    async changePin(pin: string) {
      await vault.changePin(pin, key.current!);
      if (await vault.biometricsEnabled()) await vault.enableBiometrics(key.current!);
    },

    setRecovery: (answers: Answer[]) => vault.setRecovery(key.current!, answers),

    /** For a forgotten PIN: the security answers gave us the data key, so give it a new PIN. */
    async resetPin(dataKey: Uint8Array, pin: string) {
      await vault.changePin(pin, dataKey);
      if (await vault.biometricsEnabled()) await vault.enableBiometrics(dataKey).catch(() => {});
      await this.unlocked(dataKey);
    },

    async erase() {
      await clearReminders();
      drafts.clear();
      wipeTemp();
      eraseLocalData();
      await vault.destroyVaultKeys();
      await SecureStore.deleteItemAsync('session');
      await SecureStore.deleteItemAsync('mode');
      key.current = null;
      setSession(null);
      setItems([]);
      setPhase('onboarding');
    },
  };
}

const Context = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useAppState()}>{children}</Context.Provider>;
}

export const useApp = () => useContext(Context)!;
