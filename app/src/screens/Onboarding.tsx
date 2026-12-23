import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { biometricsAvailable } from '../security/vault';
import { useApp, type Mode } from '../ui/AppContext';
import type { Answer } from '../lib/recovery';
import { Art, Button, colors, GradientIcon, Icon, Row, Screen, s, showError } from '../ui/components';
import { PinPad } from '../ui/PinPad';
import { SecurityQuestions } from './SecurityQuestions';

export const REPO_URL = 'https://github.com/n0v1d/Personal-Document-Management';

const SLIDES = [
  { icon: 'folder-lock', title: 'All your papers',
    text: 'Aadhaar, PAN, passports, property, insurance, bills and certificates. Scan once, search any time.',
    chips: [{ icon: 'card-account-details', label: 'Aadhaar' }, { icon: 'passport', label: 'Passport' }, { icon: 'home-city', label: 'Property' }] },
  { icon: 'bell-ring', title: 'Never miss a date',
    text: 'Insurance, pollution certificate, warranty or bill: you are reminded 30, 7 and 1 day before.',
    chips: [{ icon: 'car-side', label: 'PUC due' }, { icon: 'shield-check', label: 'Insurance' }, { icon: 'flash', label: 'Bills' }] },
  { icon: 'piggy-bank', title: 'Watch FDs grow',
    text: 'Add your fixed deposits to see the maturity amount and a bar that fills as the date gets closer.',
    chips: [{ icon: 'currency-inr', label: 'Maturity' }, { icon: 'trending-up', label: 'Progress' }, { icon: 'autorenew', label: 'Auto-renew' }] },
  { icon: 'shield-lock', title: 'Locked and private',
    text: 'PIN and Face ID or fingerprint. Files on this phone are encrypted, and the app locks when you leave it.',
    chips: [{ icon: 'dialpad', label: 'PIN' }, { icon: 'fingerprint', label: 'Biometrics' }, { icon: 'lock', label: 'Encrypted' }] },
  { icon: 'server', title: 'Your own cloud',
    text: 'Optional: to share with family, run our Docker server on your computer (docker compose up -d), then enter its address here.',
    chips: [{ icon: 'docker', label: 'Docker' }, { icon: 'account-group', label: 'Family' }, { icon: 'cloud-lock', label: 'Self-hosted' }] },
];

export function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode | null>(null);
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(false);
  const [answers, setAnswers] = useState<Answer[] | null>(null);

  useEffect(() => setBio(biometricsAvailable()), []);

  const finish = (useBio: boolean, chosen: Answer[]) => app.setUp(mode!, pin, useBio, chosen).catch(showError);

  let content;
  if (step < SLIDES.length) {
    const slide = SLIDES[step];
    const last = step === SLIDES.length - 1;
    content = (
      <ScrollView contentContainerStyle={o.page} bounces={false}>
        <View style={o.header}>
          <GradientIcon name="shield-home" size={40} />
          <Text style={o.brand}>Family Vault</Text>
          {!last && (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip tour" hitSlop={12} onPress={() => setStep(SLIDES.length)} style={o.link}>
              <Text style={o.linkText}>Skip tour</Text>
              <Icon name="arrow-right" size={18} />
            </Pressable>
          )}
        </View>
        <Art icon={slide.icon} chips={slide.chips} />
        <Text style={o.step}>STEP {step + 1} OF {SLIDES.length}</Text>
        <Text style={o.title} adjustsFontSizeToFit numberOfLines={1}>{slide.title}</Text>
        <Text style={o.text}>{slide.text}</Text>
        <View style={o.dots}>
          {SLIDES.map((x, i) => <View key={x.title} style={[o.dot, i === step && o.dotOn]} />)}
        </View>
        <Button icon={last ? 'check' : 'arrow-right'} title={last ? 'Get started' : 'Next'} onPress={() => setStep(step + 1)} />
        {last && (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(REPO_URL)} style={[o.link, { alignSelf: 'center' }]}>
            <Icon name="github" size={18} />
            <Text style={o.linkText}>Hosting guide on GitHub</Text>
          </Pressable>
        )}
      </ScrollView>
    );
  } else if (!mode) {
    content = (
      <Screen>
        <Art compact icon="shield-home" chips={[{ icon: 'cellphone-lock', label: 'On phone' }, { icon: 'cloud-lock', label: 'On server' }]} />
        <Text style={s.title}>How do you want to use it?</Text>
        <Row icon="cellphone-lock" title="Only on this phone" subtitle="Offline. Nothing leaves your device." onPress={() => setMode('local')} />
        <Row icon="server-network" color="#087F5B" title="Connect to my own server" subtitle="Share with family. You need a running Family Vault server." onPress={() => setMode('server')} />
        <Button kind="secondary" icon="arrow-left" title="Back to tour" onPress={() => setStep(0)} />
      </Screen>
    );
  } else if (!pin) {
    content = (
      <Screen>
        <PinPad
          key={first ? 'confirm' : 'create'}
          title={first ? 'Repeat your PIN' : 'Create a 6-digit PIN'}
          message={error || (first ? '' : 'You will set up recovery questions next.')}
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
          }}
        />
      </Screen>
    );
  } else if (!answers) {
    content = (
      <SecurityQuestions onDone={async (chosen) => {
        if (bio) return setAnswers(chosen);
        await finish(false, chosen);
      }} />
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
        <Button icon="fingerprint" title="Turn on" onPress={() => finish(true, answers)} />
        <Button kind="secondary" icon="dialpad" title="PIN only" onPress={() => finish(false, answers)} />
      </Screen>
    );
  }
  return <SafeAreaView style={s.flex}>{content}</SafeAreaView>;
}

const o = StyleSheet.create({
  page: { flexGrow: 1, padding: 20, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.text },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6 },
  linkText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  step: { color: colors.navy, fontSize: 13, fontWeight: '800', letterSpacing: 2, marginTop: 8 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  text: { color: colors.dim, fontSize: 16, lineHeight: 24, minHeight: 72 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#C6D2DE' },
  dotOn: { width: 28, backgroundColor: colors.primary },
});
