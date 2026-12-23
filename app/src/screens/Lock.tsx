import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as vault from '../security/vault';
import { useApp } from '../ui/AppContext';
import { Button, confirm, Screen, s, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';
import { Recover } from './Recover';

export function Lock() {
  const app = useApp();
  const [message, setMessage] = useState('');
  const [bio, setBio] = useState(false);
  const [wait, setWait] = useState(0);
  const [recovering, setRecovering] = useState<string[] | null>(null);

  const erase = () => confirm(
    'Erase this app?',
    'Erasing removes everything stored on this phone and cannot be undone. Documents on your server are not affected.',
    'Erase', () => app.erase().catch(showError));

  async function forgot() {
    const ids = await vault.recoveryQuestions();
    if (ids) setRecovering(ids);
    else erase();
  }

  async function useBiometrics() {
    const key = await vault.unlockWithBiometrics();
    if (key) await app.unlocked(key);
  }

  useEffect(() => {
    vault.lockoutSeconds().then(setWait);
    // The app locks as it goes to the background, so wait until it is in front before asking for a face or finger.
    let sub: { remove(): void } | undefined;
    vault.biometricsEnabled().then((on) => {
      setBio(on);
      if (!on) return;
      if (AppState.currentState === 'active') return void useBiometrics();
      sub = AppState.addEventListener('change', (state) => {
        if (state !== 'active') return;
        sub?.remove();
        useBiometrics();
      });
    });
    return () => sub?.remove();
  }, []);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => vault.lockoutSeconds().then(setWait), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (recovering) return <Recover questions={recovering} onCancel={() => setRecovering(null)} onErase={erase} />;

  return (
    <SafeAreaView style={s.flex}>
      <Screen>
        <PinPad
          title="Family Vault"
          message={wait ? `Too many wrong PINs. Try again in ${wait}s.` : message || 'Enter your PIN'}
          onBiometric={bio ? useBiometrics : undefined}
          onComplete={async (pin) => {
            try {
              const key = await vault.unlockWithPin(pin);
              if (key) return await app.unlocked(key);
              setMessage('Wrong PIN');
              setWait(await vault.lockoutSeconds());
            } catch (err) {
              showError(err);
            }
          }}
        />
        <Button kind="secondary" icon="lock-question" title="Forgot PIN?" onPress={() => forgot().catch(showError)} />
      </Screen>
    </SafeAreaView>
  );
}
