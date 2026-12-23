import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import * as vault from '../security/vault';
import { useApp } from '../ui/AppContext';
import { Screen, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';

export default function ChangePin() {
  const app = useApp();
  const [step, setStep] = useState<'current' | 'new' | 'repeat'>('current');
  const [first, setFirst] = useState('');
  const [message, setMessage] = useState('');

  async function entered(pin: string) {
    try {
      if (step === 'current') {
        if (await vault.unlockWithPin(pin)) {
          setMessage('');
          return setStep('new');
        }
        const wait = await vault.lockoutSeconds();
        return setMessage(wait ? `Too many wrong PINs. Wait ${wait}s.` : 'Wrong PIN');
      }
      if (step === 'new') {
        setFirst(pin);
        setMessage('');
        return setStep('repeat');
      }
      if (pin !== first) {
        setMessage('The PINs did not match.');
        return setStep('new');
      }
      await app.changePin(pin);
      Alert.alert('PIN changed');
      router.back();
    } catch (err) {
      showError(err);
    }
  }

  const titles = { current: 'Current PIN', new: 'New PIN', repeat: 'Repeat new PIN' };
  return (
    <Screen>
      <PinPad key={step} title={titles[step]} message={message} onComplete={entered} />
    </Screen>
  );
}
