import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as vault from '../security/vault';
import { useApp } from '../ui/AppContext';
import { Button, confirm, Screen, s, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';

export function Lock() {
  const app = useApp();
  const [message, setMessage] = useState('');
  const [bio, setBio] = useState(false);
  const [wait, setWait] = useState(0);

  async function useBiometrics() {
    const key = await vault.unlockWithBiometrics();
    if (key) await app.unlocked(key);
  }

  useEffect(() => {
    vault.lockoutSeconds().then(setWait);
    vault.biometricsEnabled().then((on) => {
      setBio(on);
      if (on) useBiometrics();
    });
  }, []);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => vault.lockoutSeconds().then(setWait), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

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
        <Button
          kind="secondary" title="Forgot PIN?"
          onPress={() => confirm(
            'Erase this app?',
            'A forgotten PIN cannot be recovered. Erasing removes everything stored on this phone. Documents on your server are not affected.',
            'Erase', () => app.erase().catch(showError))}
        />
      </Screen>
    </SafeAreaView>
  );
}
