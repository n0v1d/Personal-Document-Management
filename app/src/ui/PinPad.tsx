import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PIN_LENGTH } from '../security/vault';
import { colors, GradientIcon, Icon, s } from './components';

/** Six-digit entry. `onComplete` receives the PIN; the pad clears itself afterwards. */
export function PinPad({ title, message, onComplete, onBiometric }: {
  title: string; message?: string; onComplete: (pin: string) => void | Promise<void>; onBiometric?: () => void;
}) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return;
    setBusy(true);
    // Let the sixth dot paint before the key derivation occupies the JS thread.
    const timer = setTimeout(async () => {
      try {
        await onComplete(pin);
      } finally {
        setPin('');
        setBusy(false);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [pin]);

  const press = (key: string) => !busy && setPin((p) => (key === 'del' ? p.slice(0, -1) : (p + key).slice(0, PIN_LENGTH)));

  return (
    <View style={p.wrap}>
      <GradientIcon name="shield-lock-outline" size={72} />
      <Text style={s.title}>{title}</Text>
      <Text style={[s.dim, p.message]}>{busy ? 'Checking…' : message ?? ' '}</Text>
      <View style={p.dots}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => <View key={i} style={[p.dot, i < pin.length && p.dotOn]} />)}
      </View>
      <View style={p.keys}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((key) => {
          if (key === 'bio' && !onBiometric) return <View key={key} style={p.spacer} />;
          return (
            <Pressable
              key={key} accessibilityRole="button"
              accessibilityLabel={key === 'del' ? 'Delete' : key === 'bio' ? 'Use biometrics' : key}
              onPress={() => (key === 'bio' ? onBiometric!() : press(key))}
              style={({ pressed }) => [p.key, pressed && { backgroundColor: colors.soft }]}>
              {key === 'del' ? <Icon name="backspace-outline" size={26} />
                : key === 'bio' ? <Icon name="fingerprint" size={32} />
                : <Text style={p.digit}>{key}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const p = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 16 },
  message: { textAlign: 'center', minHeight: 36, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 16, marginBottom: 12 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.primary },
  dotOn: { backgroundColor: colors.primary },
  keys: { flexDirection: 'row', flexWrap: 'wrap', width: 280, rowGap: 14, columnGap: 20 },
  key: { width: 80, height: 72, borderRadius: 36, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(36, 41, 90, 0.10)' },
  spacer: { width: 80, height: 72 },
  digit: { fontSize: 28, color: colors.text },
});
