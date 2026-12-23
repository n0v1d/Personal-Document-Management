import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { SecurityQuestions } from '../screens/SecurityQuestions';
import * as vault from '../security/vault';
import { useApp } from '../ui/AppContext';
import { Screen, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';

/** Asks for the PIN first, so someone handed an unlocked phone cannot plant their own answers. */
export default function Recovery() {
  const app = useApp();
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState('');

  if (!confirmed) {
    return (
      <Screen>
        <PinPad title="Enter your PIN" message={message} onComplete={async (pin) => {
          try {
            if (await vault.unlockWithPin(pin)) return setConfirmed(true);
            const wait = await vault.lockoutSeconds();
            setMessage(wait ? `Too many wrong PINs. Wait ${wait}s.` : 'Wrong PIN');
          } catch (err) {
            showError(err);
          }
        }} />
      </Screen>
    );
  }
  return (
    <SecurityQuestions saveLabel="Save answers" onDone={async (answers) => {
      await app.setRecovery(answers);
      Alert.alert('Security questions saved');
      router.back();
    }} />
  );
}
