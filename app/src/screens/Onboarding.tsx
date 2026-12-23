import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { biometricsAvailable } from '../security/vault';
import { useApp, type Mode } from '../ui/AppContext';
import { Button, GradientIcon, Row, Screen, s, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';

export const REPO_URL = 'https://github.com/YOUR_USERNAME/family-vault';

const SLIDES = [
  { icon: 'folder-lock-outline', tone: 'brand' as const, title: 'Your family’s papers, in one vault',
    text: 'Aadhaar, PAN, passports, property papers, insurance, bills, warranties and certificates. Scan them once and search them any time.' },
  { icon: 'bell-ring-outline', tone: 'alerts' as const, title: 'Never miss a renewal',
    text: 'Add vehicles with their insurance and pollution dates, and fixed deposits with their maturity. You get reminders 30, 7 and 1 day before.' },
  { icon: 'shield-lock-outline', tone: 'money' as const, title: 'Locked and encrypted',
    text: 'A 6-digit PIN, plus fingerprint or Face ID. Documents on this phone are encrypted, so a file manager cannot read them.' },
  { icon: 'server-outline', tone: 'vehicles' as const, title: 'Host it yourself (optional)',
    text: 'To share with family, run the server on your own computer:\n\n1. Install Docker.\n2. Download the project from GitHub.\n3. In the server folder run:  docker compose up -d\n4. Read the setup code:  docker compose logs vault\n5. Enter your server address, port and code here.' },
];

export function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode | null>(null);
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(false);

  useEffect(() => setBio(biometricsAvailable()), []);

  const finish = (useBio: boolean, chosen = pin) => app.setUp(mode!, chosen, useBio).catch(showError);

  let content;
  if (step < SLIDES.length) {
    const slide = SLIDES[step];
    content = (
      <Screen>
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 32 }}>
          <GradientIcon name={slide.icon} tone={slide.tone} />
          <Text style={[s.title, { textAlign: 'center' }]}>{slide.title}</Text>
          <Text style={s.body}>{slide.text}</Text>
          <Text style={s.dim}>{step + 1} of {SLIDES.length}</Text>
        </View>
        {step === SLIDES.length - 1 && (
          <Button kind="secondary" icon="github" title="Hosting guide on GitHub" onPress={() => Linking.openURL(REPO_URL)} />
        )}
        <Button title="Next" onPress={() => setStep(step + 1)} />
        {step < SLIDES.length - 1 && <Button kind="secondary" title="Skip tutorial" onPress={() => setStep(SLIDES.length)} />}
      </Screen>
    );
  } else if (!mode) {
    content = (
      <Screen>
        <Text style={s.title}>How do you want to use it?</Text>
        <Row icon="cellphone-lock" title="Only on this phone" subtitle="Offline. Nothing leaves your device." onPress={() => setMode('local')} />
        <Row icon="server-network" title="Connect to my own server" subtitle="Share with family. You need a running Family Vault server." onPress={() => setMode('server')} />
        <Button kind="secondary" title="Back to tutorial" onPress={() => setStep(0)} />
      </Screen>
    );
  } else if (!pin) {
    content = (
      <Screen>
        <PinPad
          key={first ? 'confirm' : 'create'}
          title={first ? 'Repeat your PIN' : 'Create a 6-digit PIN'}
          message={error || (first ? '' : 'There is no way to recover a forgotten PIN.')}
          onComplete={async (value) => {
            if (!first) {
              setError('');
              return setFirst(value);
            }
            if (value !== first) {
              setError('The PINs did not match. Start again.');
              return setFirst('');
            }
            setPin(value);
            if (!bio) await finish(false, value);
          }}
        />
      </Screen>
    );
  } else {
    content = (
      <Screen>
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 48 }}>
          <GradientIcon name="fingerprint" />
          <Text style={s.title}>Unlock with biometrics?</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>
            Use your fingerprint or face instead of typing the PIN. Anyone enrolled on this phone will be able to open the vault.
          </Text>
        </View>
        <Button title="Turn on" onPress={() => finish(true)} />
        <Button kind="secondary" title="PIN only" onPress={() => finish(false)} />
      </Screen>
    );
  }
  return <SafeAreaView style={s.flex}>{content}</SafeAreaView>;
}
