/**
 * The data key is random and encrypts everything the app stores. The PIN never encrypts data directly:
 * it (plus a random per-device secret) unwraps the data key, so changing the PIN is instant.
 * Both live in the Keychain / Android Keystore and never leave this device.
 */
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { scrypt } from 'react-native-quick-crypto';
import { fromBase64, toBase64 } from '../lib/base64';
import { recoverySecret, type Answer } from '../lib/recovery';
import { decrypt, encrypt } from './aes';

export const PIN_LENGTH = 6;
const FREE_ATTEMPTS = 5;

const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const BIO: SecureStore.SecureStoreOptions = {
  ...OPTS,
  requireAuthentication: true,
  authenticationPrompt: 'Unlock Family Vault',
  keychainService: 'familyvault.biometric',
};

const get = (k: string) => SecureStore.getItemAsync(k, OPTS);
const set = (k: string, v: string) => SecureStore.setItemAsync(k, v, OPTS);
const del = (k: string) => SecureStore.deleteItemAsync(k, OPTS);

/** Native scrypt: a JavaScript implementation takes minutes on a phone at this cost. */
const deriveKey = (pin: string, salt: Uint8Array) =>
  new Promise<Uint8Array>((resolve, reject) =>
    scrypt(pin, salt as Uint8Array<ArrayBuffer>, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(new Uint8Array(key!)),
    ),
  );

export const isSetUp = async () => !!(await get('wrappedKey'));

/** The data key sealed under a secret, as one entry so salt and key can never get out of step. */
async function seal(secret: string, dataKey: Uint8Array) {
  const salt = getRandomBytes(32);
  const wrapped = await encrypt(await deriveKey(secret, salt), dataKey);
  return `${toBase64(salt)}.${toBase64(wrapped)}`;
}

async function open(secret: string, sealed: string): Promise<Uint8Array | null> {
  const [salt, wrapped] = sealed.split('.').map(fromBase64);
  try {
    return await decrypt(await deriveKey(secret, salt), wrapped);
  } catch {
    return null;
  }
}

const storeWrapped = async (pin: string, dataKey: Uint8Array) => set('wrappedKey', await seal(pin, dataKey));

export async function createVault(pin: string): Promise<Uint8Array> {
  await disableBiometrics();
  await Promise.all(['failures', 'recovery'].map(del));
  const dataKey = getRandomBytes(32);
  await storeWrapped(pin, dataKey);
  return dataKey;
}

export const changePin = storeWrapped;

/** Seconds the user must still wait before another attempt. */
export async function lockoutSeconds(): Promise<number> {
  const raw = await get('failures');
  if (!raw) return 0;
  const { until } = JSON.parse(raw);
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

/** PIN and security-answer guesses share one counter. */
async function attempt(secret: string, sealed: string) {
  if (await lockoutSeconds()) return null;
  const raw = await get('failures');
  const count: number = raw ? JSON.parse(raw).count : 0;
  // Recorded before checking, so killing the app does not reset the counter.
  const delay = count + 1 >= FREE_ATTEMPTS ? 30_000 * 2 ** Math.min(count + 1 - FREE_ATTEMPTS, 7) : 0;
  await set('failures', JSON.stringify({ count: count + 1, until: Date.now() + delay }));

  const dataKey = await open(secret, sealed);
  if (dataKey) await del('failures');
  return dataKey;
}

export const unlockWithPin = async (pin: string) => attempt(pin, (await get('wrappedKey'))!);

/** A second copy of the data key, opened by the security answers, for resetting a forgotten PIN. */
export async function setRecovery(dataKey: Uint8Array, answers: Answer[]) {
  const sealed = await seal(recoverySecret(answers), dataKey);
  await set('recovery', JSON.stringify({ ids: answers.map((a) => a.id), sealed }));
}

/** The ids of the questions chosen, or null if recovery was never set up. */
export async function recoveryQuestions(): Promise<string[] | null> {
  const raw = await get('recovery');
  return raw ? JSON.parse(raw).ids : null;
}

export async function unlockWithAnswers(answers: Answer[]) {
  const raw = await get('recovery');
  return raw ? attempt(recoverySecret(answers), JSON.parse(raw).sealed) : null;
}

export const biometricsAvailable = () => SecureStore.canUseBiometricAuthentication();
export const biometricsEnabled = async () => (await get('biometrics')) === 'on';

export async function enableBiometrics(dataKey: Uint8Array) {
  await SecureStore.setItemAsync('biometricKey', toBase64(dataKey), BIO);
  await set('biometrics', 'on');
}

export async function disableBiometrics() {
  await SecureStore.deleteItemAsync('biometricKey', BIO);
  await del('biometrics');
}

/** The OS only releases the key after Face ID or fingerprint succeeds. */
export async function unlockWithBiometrics(): Promise<Uint8Array | null> {
  try {
    const value = await SecureStore.getItemAsync('biometricKey', BIO);
    if (value) await del('failures');
    return value ? fromBase64(value) : null;
  } catch {
    return null;
  }
}

export async function destroyVaultKeys() {
  await disableBiometrics();
  await Promise.all(['wrappedKey', 'failures', 'recovery'].map(del));
}
